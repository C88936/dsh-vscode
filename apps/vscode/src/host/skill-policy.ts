/** Persisted per-Skill disable list for the VS Code surface. */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'

/** One Skill hidden from catalogs and named loads, keyed by the discovery root that owns it. */
export interface DisabledSkill {
  /** Absolute discovery root directory; empty hides every skill with this name. */
  readonly root: string
  /** Kebab-case skill name. */
  readonly name: string
}

/** File name inside the DSH home. */
const DISABLED_FILE = 'skills-disabled.json'

/** Kebab-case names the catalog addresses. */
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * Read the persisted disable list.
 *
 * A missing or unreadable file disables nothing. A legacy list of bare names
 * hides those names across every root, and malformed entries are skipped with a
 * warning so one bad row cannot drop the rest.
 * @param home - DSH home directory holding the file.
 * @param warn - optional diagnostic sink for skipped entries.
 * @returns the disable list.
 */
export function readDisabledSkills(home: string, warn?: (message: string) => void): DisabledSkill[] {
  let raw: string
  try {
    raw = readFileSync(join(home, DISABLED_FILE), 'utf8')
  } catch {
    return []
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw) as unknown
  } catch (error) {
    warn?.(`dsh: ignored ${DISABLED_FILE}: ${error instanceof Error ? error.message : String(error)}`)
    return []
  }
  const rows = Array.isArray(parsed)
    ? parsed
    : isRecord(parsed) && Array.isArray(parsed.disabled) ? parsed.disabled : undefined
  if (rows === undefined) {
    warn?.(`dsh: ignored ${DISABLED_FILE}: expected an array of skill entries`)
    return []
  }
  const entries: DisabledSkill[] = []
  for (const row of rows) {
    const entry = parseEntry(row)
    if (entry === undefined) {
      warn?.(`dsh: ignored malformed entry in ${DISABLED_FILE}: ${JSON.stringify(row)}`)
      continue
    }
    entries.push(entry)
  }
  return entries
}

/**
 * Persist the disable list, replacing the previous file atomically.
 * @param home - DSH home directory holding the file.
 * @param entries - complete disable list.
 */
export function writeDisabledSkills(home: string, entries: readonly DisabledSkill[]): void {
  mkdirSync(home, { recursive: true })
  const file = join(home, DISABLED_FILE)
  const temporary = `${file}.${String(process.pid)}.tmp`
  writeFileSync(temporary, `${JSON.stringify({ disabled: entries }, null, 2)}\n`)
  renameSync(temporary, file)
}

/**
 * @param value - one parsed file row.
 * @returns the entry, or undefined when the row is not addressable.
 */
function parseEntry(value: unknown): DisabledSkill | undefined {
  if (typeof value === 'string') return SKILL_NAME.test(value) ? { root: '', name: value } : undefined
  if (!isRecord(value)) return undefined
  const name = value.name
  const root = value.root
  if (typeof name !== 'string' || !SKILL_NAME.test(name)) return undefined
  if (root === undefined) return { root: '', name }
  if (typeof root !== 'string' || root.length === 0 || !isAbsolute(root)) return undefined
  return { root, name }
}

/**
 * @param value - parsed JSON value.
 * @returns whether it is a non-array object.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
