/**
 * Delta planning for the update channel.
 *
 * The release manifest lists every archive entry with its digest and byte range,
 * and the downloader caches the manifest of the package it installed. Comparing
 * the two yields the ranges to fetch from the new archive and the ranges to copy
 * from the previous one, so an update transfers only what changed.
 *
 * @module @deepseek-ai/dsh-vscode/host/update/delta
 */

import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/** Schema marker the publisher writes into a release manifest. */
export const RELEASE_MANIFEST_SCHEMA = 'dsh-vscode-release-manifest/v1'

/** One archive entry with the range its bytes occupy in the VSIX. */
export interface ReleaseEntry {
  /** Archive path, for example `extension/package.json`. */
  readonly path: string
  /** Uncompressed size in bytes. */
  readonly size: number
  /** Digest of the uncompressed bytes. */
  readonly sha256: string
  /** Offset of the entry's compressed bytes inside the VSIX. */
  readonly offset: number
  /** Number of compressed bytes at {@link offset}. */
  readonly compressedSize: number
  /** Digest of the bytes at the published compressed range. */
  readonly compressedSha256?: string
}

/** A parsed release manifest. */
export interface ReleaseManifest {
  /** Schema marker; the planner refuses anything else. */
  readonly schemaVersion: string
  /** Version this manifest describes. */
  readonly version: string
  /** Entries sorted by path. */
  readonly files: readonly ReleaseEntry[]
}

/** One contiguous read: where it come from, how much, and where it lands. */
export interface RangeStep {
  /** Path the bytes belong to, for diagnostics and digest checks. */
  readonly path: string
  /** Offset in the source archive (new or previous, per the step's list). */
  readonly offset: number
  /** Byte count to read at that offset. */
  readonly length: number
  /** Offset in the reassembled archive. */
  readonly target: number
}

/** How to build the next archive from the two the plan was computed with. */
export interface DeltaPlan {
  /** Ranges fetched from the new VSIX. */
  readonly fetch: readonly RangeStep[]
  /** Ranges copied from the previous VSIX. */
  readonly reuse: readonly RangeStep[]
  /** Compressed bytes the downloader must fetch. */
  readonly fetchBytes: number
  /** Compressed bytes copied locally. */
  readonly reuseBytes: number
  /** Compressed bytes in the finished archive. */
  readonly totalBytes: number
  /** Entries that are new or changed. */
  readonly changed: readonly string[]
}

/**
 * Validate a decoded manifest. The publisher writes it, but the file crosses a
 * network boundary, so fields are checked before any range is trusted.
 * @param value - decoded JSON.
 * @returns the manifest, or the reason it was rejected.
 */
export function parseReleaseManifest(value: unknown): ReleaseManifest | string {
  if (typeof value !== 'object' || value === null) return 'the manifest is not an object'
  const record = value as Record<string, unknown>
  if (record.schemaVersion !== RELEASE_MANIFEST_SCHEMA) {
    return `expected ${RELEASE_MANIFEST_SCHEMA}, read ${String(record.schemaVersion)}`
  }
  const extension = record.extension
  if (typeof extension !== 'object' || extension === null) return 'the manifest names no extension'
  const version = (extension as Record<string, unknown>).version
  if (typeof version !== 'string' || version === '') return 'the manifest names no version'
  if (!Array.isArray(record.files)) return 'the manifest lists no files'
  const files: ReleaseEntry[] = []
  for (const item of record.files) {
    if (typeof item !== 'object' || item === null) return 'a file row is not an object'
    const row = item as Record<string, unknown>
    const path = row.path
    const sha256 = row.sha256
    const offset = row.offset
    const compressedSize = row.compressedSize
    const size = row.size
    if (typeof path !== 'string' || path === '') return 'a file row names no path'
    if (typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/u.test(sha256)) return `${path}: bad sha256`
    if (typeof offset !== 'number' || !Number.isSafeInteger(offset) || offset < 0) return `${path}: bad offset`
    if (typeof compressedSize !== 'number' || !Number.isSafeInteger(compressedSize) || compressedSize < 0) return `${path}: bad compressedSize`
    if (typeof size !== 'number' || !Number.isSafeInteger(size) || size < 0) return `${path}: bad size`
    const compressedSha256 = row.compressedSha256
    if (compressedSha256 !== undefined && (typeof compressedSha256 !== 'string' || !/^[0-9a-f]{64}$/u.test(compressedSha256))) return `${path}: bad compressedSha256`
    files.push({ path, size, sha256, offset, compressedSize, ...compressedSha256 === undefined ? {} : { compressedSha256 } })
  }
  return { schemaVersion: RELEASE_MANIFEST_SCHEMA, version, files }
}

/**
 * Read a bounded per-entry manifest from an HTTP or shared-file response.
 * @param response - response carrying the manifest.
 * @returns a valid manifest, or undefined if it is unusable.
 */
export async function readReleaseManifest(response: Response): Promise<ReleaseManifest | undefined> {
  if (!response.ok || response.body === null) return undefined
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      size += chunk.value.byteLength
      if (size > 32 * 1024 * 1024) {
        await reader.cancel()
        return undefined
      }
      chunks.push(chunk.value)
    }
  } finally {
    reader.releaseLock()
  }
  const parsed = parseReleaseManifest(JSON.parse(Buffer.concat(chunks, size).toString('utf8')))
  return typeof parsed === 'string' ? undefined : parsed
}

/**
 * Plan the transfer between the installed package and the published one.
 *
 * An entry is reused when the previous manifest carries the same path and the
 * same digest; otherwise its range is fetched from the new archive. Both sides
 * are laid out at their new positions, so the caller writes each range to its
 * `target` offset and ends up with the published archive byte for byte.
 * @param previous - manifest of the archive the client already has, when any.
 * @param next - manifest of the published archive.
 * @param archiveSize - when supplied, reconstructs ZIP headers and directory within this declared size.
 * @returns the ranges to fetch and to reuse.
 */
export function planDelta(previous: ReleaseManifest | undefined, next: ReleaseManifest, archiveSize?: number): DeltaPlan {
  const known = new Map(previous?.files.map(entry => [entry.path, entry]) ?? [])
  const fetchRanges: RangeStep[] = []
  const reuseRanges: RangeStep[] = []
  const changed: string[] = []
  let fetchBytes = 0
  let reuseBytes = 0
  let target = 0
  const entries = archiveSize === undefined ? next.files : [...next.files].sort((a, b) => a.offset - b.offset)
  const fetchRange = (path: string, offset: number, length: number, destination: number): void => {
    if (length === 0) return
    const last = fetchRanges.at(-1)
    if (last !== undefined && last.offset + last.length === offset && last.target + last.length === destination) {
      fetchRanges[fetchRanges.length - 1] = { ...last, length: last.length + length }
    } else {
      fetchRanges.push({ path, offset, length, target: destination })
    }
    fetchBytes += length
  }
  for (const entry of entries) {
    if (archiveSize !== undefined) {
      if (entry.offset + entry.compressedSize > archiveSize || entry.offset < target) {
        throw new Error('delta: entry range is outside the archive or overlaps another entry')
      }
      fetchRange(entry.path, target, entry.offset - target, target)
      target = entry.offset
    }
    if (archiveSize !== undefined && entry.compressedSize === 0) continue
    const before = known.get(entry.path)
    if (before !== undefined && before.sha256 === entry.sha256 && before.compressedSize === entry.compressedSize
      && (archiveSize === undefined || (entry.compressedSha256 !== undefined && before.compressedSha256 === entry.compressedSha256))) {
      reuseRanges.push({ path: entry.path, offset: before.offset, length: before.compressedSize, target })
      reuseBytes += before.compressedSize
    } else {
      fetchRange(entry.path, entry.offset, entry.compressedSize, target)
      changed.push(entry.path)
    }
    target += entry.compressedSize
  }
  if (archiveSize !== undefined) fetchRange('ZIP directory', target, archiveSize - target, target)
  return { fetch: fetchRanges, reuse: reuseRanges, fetchBytes, reuseBytes, totalBytes: archiveSize ?? target, changed }
}

/** A finished archive plus how many bytes each source contributed. */
export interface AssembledRelease {
  /** The published archive, byte for byte. */
  readonly bytes: Buffer
  /** Compressed bytes fetched from the network. */
  readonly fetched: number
  /** Compressed bytes copied from the previous archive. */
  readonly reused: number
}

/**
 * Build the published archive from the plan.
 *
 * Reused ranges are copied out of the previous archive and fetched ranges come
 * from the caller's `fetchRange`, which owns retries and resume. Every range
 * must deliver exactly the promised length: a short read would shift every later
 * entry and only surface as a whole-archive digest mismatch.
 * @param previous - archive the plan reused ranges from, when it has any.
 * @param plan - ranges produced by {@link planDelta}.
 * @param fetchRange - reads `length` bytes at `offset` from the published archive.
 * @returns the assembled archive and the byte counts.
 * @throws when a reused range has no previous archive or a fetched range is short.
 */
export async function assembleRelease(
  previous: Buffer | undefined,
  plan: DeltaPlan,
  fetchRange: (offset: number, length: number) => Promise<Buffer>,
): Promise<AssembledRelease> {
  const bytes = Buffer.alloc(plan.totalBytes)
  for (const step of plan.reuse) {
    if (previous === undefined) throw new Error(`delta: no previous archive for ${step.path}`)
    const source = previous.subarray(step.offset, step.offset + step.length)
    if (source.length !== step.length) throw new Error(`delta: previous archive is short at ${step.path}`)
    source.copy(bytes, step.target)
  }
  for (let start = 0; start < plan.fetch.length; start += 8) {
    const batch = plan.fetch.slice(start, start + 8)
    const results = await Promise.allSettled(batch.map(async (step) => {
      const chunk = await fetchRange(step.offset, step.length)
      if (chunk.length !== step.length) throw new Error(`delta: fetched ${String(chunk.length)} of ${String(step.length)} bytes for ${step.path}`)
      chunk.copy(bytes, step.target)
    }))
    const failed = results.find(result => result.status === 'rejected')
    if (failed !== undefined) throw failed.reason
  }
  return { bytes, fetched: plan.fetchBytes, reused: plan.reuseBytes }
}

/** Options for one ranged read. */
export interface RangeReadOptions {
  /** Network implementation; the global fetch by default. */
  readonly fetch?: typeof globalThis.fetch
  /** Attempts allowed for one range, including the first. */
  readonly attempts?: number
  /** Called after a failed attempt, before the retry. */
  readonly onRetry?: (attempt: number, received: number, error: string) => void
}

/**
 * Read one byte range from the published archive, resuming after a short read.
 *
 * A flaky link usually drops mid-range rather than refusing the request, so a
 * retry continues from the bytes already received instead of restarting the
 * range. The caller verifies the assembled archive's digest afterwards, which
 * catches a server that ignores the Range header and answers with the whole file
 * from the start.
 * @param url - published VSIX address.
 * @param offset - first byte to read.
 * @param length - bytes to read.
 * @param options - network implementation, attempt budget, retry hook.
 * @returns exactly `length` bytes.
 * @throws when every attempt fails or the server keeps returning short data.
 */
export async function readRange(url: string, offset: number, length: number, options: RangeReadOptions = {}): Promise<Buffer> {
  const send = options.fetch ?? globalThis.fetch
  const attempts = options.attempts ?? 4
  const chunks: Buffer[] = []
  let received = 0
  let lastError = 'no attempt was made'
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const start = offset + received
    const end = offset + length - 1
    try {
      const response = await send(url, { headers: { range: `bytes=${String(start)}-${String(end)}` } })
      if (response.status !== 206) {
        await response.body?.cancel()
        throw new Error(`expected HTTP 206, received ${String(response.status)}`)
      }
      if (response.body === null) throw new Error('empty range response')
      const reader = response.body.getReader()
      try {
        for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
          if (chunk.value.byteLength > length - received) {
            await reader.cancel()
            throw new Error('range response exceeds the requested length')
          }
          chunks.push(Buffer.from(chunk.value))
          received += chunk.value.byteLength
          if (received === length) {
            await reader.cancel()
            return Buffer.concat(chunks, length)
          }
        }
      } finally {
        reader.releaseLock()
      }
      throw new Error(`short range: ${String(received)} of ${String(length)} bytes`)
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error)
      options.onRetry?.(attempt, received, lastError)
    }
  }
  throw new Error(`delta: range ${String(offset)}+${String(length)} failed after ${String(attempts)} attempts: ${lastError}`)
}

/** Everything one delta download needs, with its inputs explicit. */
export interface DeltaDownloadRequest {
  /** Published VSIX address the ranges are read from. */
  readonly url: string
  /** Manifest of the published archive. */
  readonly next: ReleaseManifest
  /** Whole archive size from the feed. */
  readonly archiveSize?: number
  /** Archive the client already has, with the manifest it was published with. */
  readonly previous?: { readonly archive: Buffer; readonly manifest: ReleaseManifest }
  /** Network implementation; the global fetch by default. */
  readonly fetch?: typeof globalThis.fetch
  /** Called after a failed range attempt. */
  readonly onRetry?: (attempt: number, received: number, error: string) => void
}

/** Result of one delta download. */
export interface DeltaDownload {
  /** The published archive, byte for byte. */
  readonly bytes: Buffer
  /** Compressed bytes fetched from the network. */
  readonly fetched: number
  /** Compressed bytes reused from the previous archive. */
  readonly reused: number
  /** Paths that were new or changed. */
  readonly changed: readonly string[]
}

/**
 * Download the published archive by fetching only the entries that changed.
 *
 * With no previous archive every range is fetched, which is the first update
 * after install; afterwards the cached archive supplies the unchanged ranges.
 * The caller must still verify `bytes` against the feed's whole-archive digest.
 * @param request - addresses, manifests, previous archive and network hooks.
 * @returns the assembled archive with transfer statistics.
 */
export async function downloadDelta(request: DeltaDownloadRequest): Promise<DeltaDownload> {
  const plan = planDelta(request.previous?.manifest, request.next, request.archiveSize)
  if (request.archiveSize !== undefined && plan.reuseBytes === 0) throw new Error('delta: no reusable ZIP entries')
  const assembled = await assembleRelease(
    request.previous?.archive,
    plan,
    (offset, length) => readRange(request.url, offset, length, {
      ...request.fetch === undefined ? {} : { fetch: request.fetch },
      ...request.onRetry === undefined ? {} : { onRetry: request.onRetry },
    }),
  )
  return { bytes: assembled.bytes, fetched: assembled.fetched, reused: assembled.reused, changed: plan.changed }
}

/**
 * Cache the archive an update installed, so the next delta has a base to reuse.
 * One version is kept; a newer install replaces the previous files.
 * @param directory - cache directory, created when missing.
 * @param manifest - manifest of the archive being stored.
 * @param archive - the packaged VSIX bytes.
 * @returns paths written.
 */
export async function storeReleaseCache(
  directory: string,
  manifest: ReleaseManifest,
  archive: Buffer,
): Promise<{ archive: string; manifest: string }> {
  await mkdir(directory, { recursive: true })
  const archivePath = join(directory, `${manifest.version}.vsix`)
  const manifestPath = join(directory, `${manifest.version}.manifest.json`)
  await writeFile(archivePath, archive)
  await writeFile(manifestPath, `${JSON.stringify({
    schemaVersion: RELEASE_MANIFEST_SCHEMA,
    extension: { version: manifest.version },
    files: manifest.files,
  })}\n`)
  return { archive: archivePath, manifest: manifestPath }
}

/**
 * Read the cached archive a delta can reuse.
 * @param directory - cache directory.
 * @param version - installed version whose cache is wanted.
 * @returns the archive and manifest, or undefined when nothing usable is cached.
 */
export async function loadReleaseCache(
  directory: string,
  version: string,
): Promise<{ archive: Buffer; manifest: ReleaseManifest } | undefined> {
  try {
    const manifestText = await readFile(join(directory, `${version}.manifest.json`), 'utf8')
    const parsed = parseReleaseManifest(JSON.parse(manifestText))
    if (typeof parsed === 'string' || parsed.version !== version) return undefined
    const archive = await readFile(join(directory, `${version}.vsix`))
    return { archive, manifest: parsed }
  } catch {
    // A missing or unreadable cache only costs a full download.
    return undefined
  }
}

/**
 * Remove cached archives except the installed version.
 * @param directory - cache directory.
 * @param keep - version that stays.
 * @returns paths removed.
 */
export async function pruneReleaseCache(directory: string, keep: string): Promise<string[]> {
  const removed: string[] = []
  for (const name of await readdir(directory).catch(() => [] as string[])) {
    if (!/\.(vsix|manifest\.json)$/u.test(name) || name.startsWith(`${keep}.`)) continue
    await rm(join(directory, name), { force: true })
    removed.push(name)
  }
  return removed
}

/** Inputs for one delta attempt against a published package. */
export interface DeltaAttempt {
  /** Directory holding the cached archive and manifest. */
  readonly directory: string
  /** Final VSIX path to write on success. */
  readonly target: string
  /** Published VSIX address the ranges are read from. */
  readonly url: string
  /** Address of the published per-entry manifest. */
  readonly manifestUrl: string
  /** Whole-archive digest the finished file must match. */
  readonly sha256: string
  /** Whole archive size from the feed. */
  readonly size?: number
  /** Version already installed; without it no cache exists to reuse. */
  readonly previousVersion?: string
  /** Network implementation; the global fetch by default. */
  readonly fetch?: typeof globalThis.fetch
}

/** What a successful delta attempt produced. */
export interface DeltaAttemptResult {
  /** Path of the written archive. */
  readonly path: string
  /** Digest of the written archive. */
  readonly sha256: string
  /** Size in bytes. */
  readonly size: number
  /** Bytes fetched from the network. */
  readonly fetched: number
  /** Bytes reused from the cached archive. */
  readonly reused: number
}

/**
 * Try to build the published archive from a cached one plus ranged reads.
 *
 * Every failure returns undefined so the caller keeps its whole-file path: a
 * delta is an optimisation, never the only way to update.
 * @param attempt - addresses, cache location, digests and network hooks.
 * @returns the written file and transfer counts, or undefined when the delta cannot complete.
 */
export async function tryDeltaDownload(attempt: DeltaAttempt): Promise<DeltaAttemptResult | undefined> {
  if (attempt.previousVersion === undefined) return undefined
  try {
    const cached = await loadReleaseCache(attempt.directory, attempt.previousVersion)
    if (cached === undefined) return undefined
    const send = attempt.fetch ?? globalThis.fetch
    const parsed = await readReleaseManifest(await send(attempt.manifestUrl, { cache: 'no-store', redirect: 'error' }))
    if (parsed === undefined) return undefined
    const result = await downloadDelta({
      url: attempt.url,
      next: parsed,
      previous: cached,
      ...attempt.size === undefined ? {} : { archiveSize: attempt.size },
      ...attempt.fetch === undefined ? {} : { fetch: attempt.fetch },
    })
    if (createHash('sha256').update(result.bytes).digest('hex') !== attempt.sha256) return undefined
    await mkdir(attempt.directory, { recursive: true })
    await writeFile(attempt.target, result.bytes)
    return { path: attempt.target, sha256: attempt.sha256, size: result.bytes.length, fetched: result.fetched, reused: result.reused }
  } catch {
    // A delta that cannot finish only costs the whole-file download.
    return undefined
  }
}
