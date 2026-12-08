import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readDisabledSkills, writeDisabledSkills } from '../src/host/skill-policy.ts'

/** Temp homes created by this file. */
const homes: string[] = []

afterEach(() => {
  for (const home of homes.splice(0)) rmSync(home, { recursive: true, force: true })
})

/**
 * @returns a fresh DSH home directory.
 */
function tempHome(): string {
  const home = mkdtempSync(join(tmpdir(), 'dsh-skill-policy-'))
  homes.push(home)
  return home
}

describe('readDisabledSkills', () => {
  it('returns an empty list without a file', () => {
    expect(readDisabledSkills(tempHome())).toEqual([])
  })

  it('round-trips entries through an atomic write', () => {
    const home = tempHome()
    const entries = [{ root: 'C:/repo/.dsh/skills', name: 'a-skill' }]
    writeDisabledSkills(home, entries)
    expect(JSON.parse(readFileSync(join(home, 'skills-disabled.json'), 'utf8'))).toEqual({ disabled: entries })
    expect(readDisabledSkills(home)).toEqual(entries)
  })

  it('reads a legacy list of names as global disables', () => {
    const home = tempHome()
    writeFileSync(join(home, 'skills-disabled.json'), JSON.stringify(['old-skill']))
    expect(readDisabledSkills(home)).toEqual([{ root: '', name: 'old-skill' }])
  })

  it('skips malformed entries and names them', () => {
    const home = tempHome()
    writeFileSync(join(home, 'skills-disabled.json'), JSON.stringify([
      { root: 'C:/repo/.dsh/skills', name: 'good-skill' },
      { root: 'relative', name: 'bad-root' },
      { name: 'Bad_Name' },
      'Bad Name',
    ]))
    const warn = vi.fn()
    expect(readDisabledSkills(home, warn)).toEqual([{ root: 'C:/repo/.dsh/skills', name: 'good-skill' }])
    expect(warn).toHaveBeenCalledTimes(3)
  })

  it('ignores a document that is not a list', () => {
    const home = tempHome()
    writeFileSync(join(home, 'skills-disabled.json'), JSON.stringify({ unexpected: true }))
    const warn = vi.fn()
    expect(readDisabledSkills(home, warn)).toEqual([])
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('expected an array'))
  })
})

