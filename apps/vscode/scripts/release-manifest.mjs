/**
 * Emit a per-entry manifest for a packaged VSIX.
 *
 * An update client compares this list with the package it already has, so it can
 * fetch only the entries that changed instead of the whole archive: each row
 * carries the entry's byte range inside the VSIX, and the client assembles a new
 * archive from unchanged ranges of the old file plus ranges fetched from the new
 * one. The manifest is release input, not a trust root: the client still verifies
 * the finished VSIX against the feed's whole-archive digest.
 *
 * Usage: node scripts/release-manifest.mjs [--vsix <file>] [--out <file>]
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { unzipSync } from 'fflate'

const here = dirname(fileURLToPath(import.meta.url))
const extensionRoot = resolve(here, '..')
const { values } = parseArgs({
  options: { vsix: { type: 'string' }, out: { type: 'string' } },
  allowPositionals: false,
})

const vsixPath = resolve(values.vsix ?? join(extensionRoot, 'dsh-vscode.vsix'))
if (!existsSync(vsixPath)) throw new Error(`release manifest: no package at ${vsixPath}`)
const outPath = resolve(values.out ?? `${vsixPath}.manifest.json`)

const archive = readFileSync(vsixPath)
const entries = unzipSync(new Uint8Array(archive))
const ranges = readCentralDirectory(archive)
const files = Object.entries(entries)
  .filter(([path]) => !path.endsWith('/'))
  .map(([path, data]) => {
    const range = ranges.get(path)
    return {
      path,
      size: data.length,
      sha256: digest(data),
      ...range === undefined ? {} : {
        offset: range.offset,
        compressedSize: range.compressedSize,
        compressedSha256: digest(archive.subarray(range.offset, range.offset + range.compressedSize)),
      },
    }
  })
  .sort((left, right) => left.path.localeCompare(right.path))

const packageJson = entries['extension/package.json']
if (packageJson === undefined) throw new Error('release manifest: missing extension/package.json')
const version = JSON.parse(Buffer.from(packageJson).toString('utf8')).version
if (typeof version !== 'string' || version === '') throw new Error('release manifest: missing extension version')
const manifest = {
  schemaVersion: 'dsh-vscode-release-manifest/v1',
  generatedAt: new Date().toISOString(),
  extension: {
    version,
    file: vsixPath.split(/[\\/]/u).pop(),
    size: statSync(vsixPath).size,
    sha256: digest(archive),
  },
  totals: {
    files: files.length,
    bytes: files.reduce((sum, file) => sum + file.size, 0),
    compressedBytes: files.reduce((sum, file) => sum + (file.compressedSize ?? 0), 0),
  },
  files,
}

writeFileSync(outPath, `${JSON.stringify(manifest, undefined, 2)}\n`)
process.stdout.write(`manifest: ${outPath}\n`)
process.stdout.write(`  ${String(manifest.totals.files)} files, ${String(manifest.totals.bytes)} bytes uncompressed, ${String(manifest.totals.compressedBytes)} compressed\n`)
process.stdout.write(`  vsix ${manifest.extension.version} ${String(manifest.extension.size)} bytes sha256 ${manifest.extension.sha256}\n`)

/**
 * Read each entry's data range from the archive's central directory.
 * @param {Buffer} buffer - the whole archive.
 * @returns {Map<string, { offset: number, compressedSize: number }>} ranges by entry path.
 */
function readCentralDirectory(buffer) {
  const ranges = new Map()
  const end = findEndOfCentralDirectory(buffer)
  if (end === -1) return ranges
  const count = buffer.readUInt16LE(end + 10)
  let cursor = buffer.readUInt32LE(end + 16)
  for (let index = 0; index < count; index += 1) {
    if (buffer.readUInt32LE(cursor) !== 0x02014b50) break
    const compressedSize = buffer.readUInt32LE(cursor + 20)
    const nameLength = buffer.readUInt16LE(cursor + 28)
    const extraLength = buffer.readUInt16LE(cursor + 30)
    const commentLength = buffer.readUInt16LE(cursor + 32)
    const localOffset = buffer.readUInt32LE(cursor + 42)
    const path = buffer.subarray(cursor + 46, cursor + 46 + nameLength).toString('utf8')
    // The local header repeats the name and extra field, so the data starts after them.
    const localNameLength = buffer.readUInt16LE(localOffset + 26)
    const localExtraLength = buffer.readUInt16LE(localOffset + 28)
    ranges.set(path, { offset: localOffset + 30 + localNameLength + localExtraLength, compressedSize })
    cursor += 46 + nameLength + extraLength + commentLength
  }
  return ranges
}

/**
 * @param {Buffer} buffer - the whole archive.
 * @returns {number} offset of the end-of-central-directory record, or -1.
 */
function findEndOfCentralDirectory(buffer) {
  const minimum = Math.max(0, buffer.length - 0x10000 - 22)
  for (let cursor = buffer.length - 22; cursor >= minimum; cursor -= 1) {
    if (buffer.readUInt32LE(cursor) === 0x06054b50) return cursor
  }
  return -1
}

/**
 * @param {Uint8Array | Buffer} data - bytes to hash.
 * @returns {string} lowercase SHA-256.
 */
function digest(data) {
  return createHash('sha256').update(data).digest('hex')
}
