/**
 * Delta planning: what an update must fetch and what it can reuse.
 */
import { describe, expect, it } from 'vitest'
import { assembleRelease, downloadDelta, tryDeltaDownload, loadReleaseCache, parseReleaseManifest, planDelta, pruneReleaseCache, readRange, storeReleaseCache, RELEASE_MANIFEST_SCHEMA, type ReleaseEntry, type ReleaseManifest } from '../src/host/update/delta.ts'

const entry = (path: string, offset: number, compressedSize: number, sha256 = path.padEnd(64, 'a')): ReleaseEntry => ({
  path, size: 100, sha256, offset, compressedSize,
})

const manifest = (version: string, files: ReleaseEntry[]): ReleaseManifest => ({ schemaVersion: RELEASE_MANIFEST_SCHEMA, version, files })

const raw = (files: ReleaseEntry[], version = '0.2.3-alpha.3'): unknown => ({
  schemaVersion: RELEASE_MANIFEST_SCHEMA,
  extension: { version },
  files,
})

describe('parseReleaseManifest', () => {
  it('accepts a well-formed manifest', () => {
    const parsed = parseReleaseManifest(raw([entry('a', 10, 20)]))
    expect(typeof parsed).toBe('object')
    expect((parsed as ReleaseManifest).version).toBe('0.2.3-alpha.3')
    expect((parsed as ReleaseManifest).files).toHaveLength(1)
  })

  it.each([
    ['not an object', 42],
    ['wrong schema', { schemaVersion: 'other', extension: { version: '1.0.0' }, files: [] }],
    ['no extension', { schemaVersion: RELEASE_MANIFEST_SCHEMA, files: [] }],
    ['no version', { schemaVersion: RELEASE_MANIFEST_SCHEMA, extension: {}, files: [] }],
    ['no files', { schemaVersion: RELEASE_MANIFEST_SCHEMA, extension: { version: '1.0.0' } }],
    ['bad digest', raw([{ ...entry('a', 0, 1), sha256: 'xyz' }])],
    ['negative offset', raw([{ ...entry('a', 0, 1), offset: -1 }])],
  ])('rejects %s', (_label, value) => {
    expect(typeof parseReleaseManifest(value)).toBe('string')
  })
})

describe('planDelta', () => {
  it('fetches a range with no previous package', () => {
    const plan = planDelta(undefined, manifest('2', [entry('a', 100, 10), entry('b', 200, 30)]))
    expect(plan.fetch.map(step => step.path)).toEqual(['a', 'b'])
    expect(plan.reuse).toEqual([])
    expect(plan.fetchBytes).toBe(40)
    expect(plan.totalBytes).toBe(40)
    expect(plan.changed).toEqual(['a', 'b'])
  })

  it('reuses unchanged entries and fetches the rest', () => {
    const before = manifest('1', [entry('keep', 5, 10, 'b'.repeat(64)), entry('edit', 20, 10, 'c'.repeat(64)), entry('gone', 30, 10, 'd'.repeat(64))])
    const next = manifest('2', [entry('keep', 500, 10, 'b'.repeat(64)), entry('edit', 510, 10, 'e'.repeat(64))])
    const plan = planDelta(before, next)
    expect(plan.changed).toEqual(['edit'])
    expect(plan.fetch).toEqual([{ path: 'edit', offset: 510, length: 10, target: 10 }])
    expect(plan.reuse).toEqual([{ path: 'keep', offset: 5, length: 10, target: 0 }])
    expect(plan.fetchBytes).toBe(10)
    expect(plan.reuseBytes).toBe(10)
    expect(plan.totalBytes).toBe(20)
  })

  it('re-fetches a same-digest entry whose compressed size changed', () => {
    const before = manifest('1', [entry('a', 0, 10, 'f'.repeat(64))])
    const next = manifest('2', [entry('a', 0, 12, 'f'.repeat(64))])
    expect(planDelta(before, next).changed).toEqual(['a'])
  })

  it('lays reused and fetched ranges at ascending targets', () => {
    const before = manifest('1', [entry('a', 0, 10, '1'.repeat(64)), entry('c', 30, 10, '3'.repeat(64))])
    const next = manifest('2', [entry('a', 0, 10, '1'.repeat(64)), entry('b', 40, 20, '2'.repeat(64)), entry('c', 60, 10, '3'.repeat(64))])
    const plan = planDelta(before, next)
    const steps = [...plan.reuse, ...plan.fetch].sort((left, right) => left.target - right.target)
    expect(steps.map(step => step.target)).toEqual([0, 10, 30])
    expect(steps.map(step => step.path)).toEqual(['a', 'b', 'c'])
  })
})

describe('assembleRelease', () => {
  const manifest = (files: ReleaseEntry[]): ReleaseManifest => ({ schemaVersion: RELEASE_MANIFEST_SCHEMA, version: '2', files })

  it('copies reused ranges and fetches changed ones into their targets', async () => {
    const previous = Buffer.from('AAAABBBBCCCC')
    const next = manifest([
      entry('keep', 0, 4, 'b'.repeat(64)),
      entry('new', 4, 4, 'c'.repeat(64)),
      entry('tail', 8, 4, 'd'.repeat(64)),
    ])
    const previousManifest: ReleaseManifest = { schemaVersion: RELEASE_MANIFEST_SCHEMA, version: '1', files: [entry('keep', 0, 4, 'b'.repeat(64)), entry('tail', 8, 4, 'd'.repeat(64))] }
    const plan = planDelta(previousManifest, next)
    const fetched: string[] = []
    const assembled = await assembleRelease(previous, plan, async (offset, length) => {
      fetched.push(`${String(offset)}:${String(length)}`)
      return Buffer.from('XXXX')
    })
    expect(assembled.bytes.toString()).toBe('AAAAXXXXCCCC')
    expect(fetched).toEqual(['4:4'])
    expect(assembled.fetched).toBe(4)
    expect(assembled.reused).toBe(8)
  })

  it('rejects a reused range without a previous archive', async () => {
    const next = manifest([entry('keep', 0, 4, 'b'.repeat(64))])
    const previousManifest: ReleaseManifest = { schemaVersion: RELEASE_MANIFEST_SCHEMA, version: '1', files: [entry('keep', 0, 4, 'b'.repeat(64))] }
    await expect(assembleRelease(undefined, planDelta(previousManifest, next), async () => Buffer.alloc(0))).rejects.toThrow('no previous archive')
  })

  it('rejects a short fetched range', async () => {
    const next = manifest([entry('new', 0, 8, 'c'.repeat(64))])
    await expect(assembleRelease(undefined, planDelta(undefined, next), async () => Buffer.alloc(4))).rejects.toThrow('fetched 4 of 8')
  })
})


describe('readRange', () => {
  const respond = (body: string, status = 206): Response => new Response(body, { status })

  it('reads one range in a single request', async () => {
    const seen: string[] = []
    const bytes = await readRange('http://x/v.vsix', 10, 4, {
      fetch: async (_url, init) => { seen.push(String((init as RequestInit).headers && ((init as RequestInit).headers as Record<string, string>)['range'])); return respond('ABCD') },
    })
    expect(bytes.toString()).toBe('ABCD')
    expect(seen).toEqual(['bytes=10-13'])
  })

  it('resumes after a short read', async () => {
    let call = 0
    const bytes = await readRange('http://x/v.vsix', 0, 8, {
      fetch: async () => { call += 1; return respond(call === 1 ? 'AAA' : 'BBBBB') },
      onRetry: () => {},
    })
    expect(bytes.toString()).toBe('AAABBBBB')
    expect(call).toBe(2)
  })

  it('gives up after the attempt budget', async () => {
    await expect(readRange('http://x/v.vsix', 0, 4, { fetch: async () => { throw new Error('offline') }, attempts: 2, onRetry: () => {} }))
      .rejects.toThrow('failed after 2 attempts: offline')
  })
})


describe('downloadDelta', () => {
  const next: ReleaseManifest = {
    schemaVersion: RELEASE_MANIFEST_SCHEMA,
    version: '2',
    files: [entry('keep', 0, 4, 'b'.repeat(64)), entry('new', 4, 4, 'c'.repeat(64))],
  }

  it('fetches everything when no archive is cached', async () => {
    const source = 'AAAABBBB'
    const result = await downloadDelta({
      url: 'http://x/v.vsix',
      next,
      fetch: async (_url, init) => {
        const range = String(((init as RequestInit).headers as Record<string, string>)['range'])
        const [start, end] = (range.replace('bytes=', '').split('-')).map(Number)
        return new Response(source.slice(start, end + 1), { status: 206 })
      },
    })
    expect(result.bytes.toString()).toBe('AAAABBBB')
    expect(result.fetched).toBe(8)
    expect(result.reused).toBe(0)
    expect(result.changed).toEqual(['keep', 'new'])
  })

  it('reuses the cached range and fetches only the new entry', async () => {
    const previous: ReleaseManifest = { schemaVersion: RELEASE_MANIFEST_SCHEMA, version: '1', files: [entry('keep', 0, 4, 'b'.repeat(64))] }
    const result = await downloadDelta({
      url: 'http://x/v.vsix',
      next,
      previous: { archive: Buffer.from('AAAA'), manifest: previous },
      fetch: async () => new Response('BBBB', { status: 206 }),
    })
    expect(result.bytes.toString()).toBe('AAAABBBB')
    expect(result.fetched).toBe(4)
    expect(result.reused).toBe(4)
    expect(result.changed).toEqual(['new'])
  })
})


describe('release cache', () => {
  it('stores, reloads and prunes cached archives', async () => {
    const { mkdtemp, rm } = await import('node:fs/promises')
    const { tmpdir } = await import('node:os')
    const { join } = await import('node:path')
    const directory = await mkdtemp(join(tmpdir(), 'dsh-release-cache-'))
    try {
      const manifest: ReleaseManifest = { schemaVersion: RELEASE_MANIFEST_SCHEMA, version: '1.0.0', files: [entry('a', 0, 4, 'b'.repeat(64))] }
      await storeReleaseCache(directory, manifest, Buffer.from('AAAA'))
      const loaded = await loadReleaseCache(directory, '1.0.0')
      expect(loaded?.archive.toString()).toBe('AAAA')
      expect(loaded?.manifest.version).toBe('1.0.0')
      expect(await loadReleaseCache(directory, '2.0.0')).toBeUndefined()

      await storeReleaseCache(directory, { ...manifest, version: '2.0.0' }, Buffer.from('BBBB'))
      const removed = await pruneReleaseCache(directory, '2.0.0')
      expect(removed.sort()).toEqual(['1.0.0.manifest.json', '1.0.0.vsix'])
      expect(await loadReleaseCache(directory, '2.0.0')).toBeDefined()
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})


describe('tryDeltaDownload', () => {
  it('writes the archive when the cached base plus ranges match the digest', async () => {
    const { mkdtemp, rm, readFile } = await import('node:fs/promises')
    const { tmpdir } = await import('node:os')
    const { join } = await import('node:path')
    const { createHash } = await import('node:crypto')
    const directory = await mkdtemp(join(tmpdir(), 'dsh-delta-attempt-'))
    try {
      const previous: ReleaseManifest = { schemaVersion: RELEASE_MANIFEST_SCHEMA, version: '1', files: [
        { ...entry('keep', 1, 4, 'b'.repeat(64)), compressedSha256: 'd'.repeat(64) },
      ] }
      await storeReleaseCache(directory, previous, Buffer.from('HAAAAZ'))
      const next: ReleaseManifest = { schemaVersion: RELEASE_MANIFEST_SCHEMA, version: '2', files: [
        { ...entry('keep', 2, 4, 'b'.repeat(64)), compressedSha256: 'd'.repeat(64) },
        entry('new', 7, 4, 'c'.repeat(64)),
      ] }
      const published = 'H2AAAAYBBBBZIP'
      const requests: string[] = []
      const wire = { schemaVersion: RELEASE_MANIFEST_SCHEMA, extension: { version: '2' }, files: next.files }
      const digest = createHash('sha256').update(published).digest('hex')
      const target = join(directory, 'out.vsix')
      const result = await tryDeltaDownload({
        directory,
        target,
        url: 'http://x/v.vsix',
        manifestUrl: 'http://x/m.json',
        sha256: digest,
        size: published.length,
        previousVersion: '1',
        fetch: async (url, init) => {
          if (String(url) === 'http://x/m.json') return new Response(JSON.stringify(wire), { status: 200 })
          const range = String(((init as RequestInit).headers as Record<string, string>)['range'])
          const [start, end] = range.replace('bytes=', '').split('-').map(Number)
          requests.push(range)
          return new Response(published.slice(start, end + 1), { status: 206 })
        },
      })
      expect(result).toMatchObject({ size: published.length, reused: 4, fetched: published.length - 4 })
      expect(requests).toEqual(['bytes=0-1', `bytes=6-${published.length - 1}`])
      expect((await readFile(target)).toString()).toBe(published)
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  it('returns undefined without a cached base', async () => {
    const result = await tryDeltaDownload({ directory: 'nowhere', target: 'nowhere/out.vsix', url: 'http://x/v.vsix', manifestUrl: 'http://x/m.json', sha256: 'a'.repeat(64) })
    expect(result).toBeUndefined()
  })
})

