import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const skillsRoot = join(import.meta.dirname, '..', 'profile', 'skills')

/** The skills the VSIX promises to ship; removing one is a product change, not a cleanup. */
const REQUIRED = [
  'dsh-mcp-setup',
  'frontend-slides',
  'grill-me',
  'grilling',
  'markitdown',
  'ppt-master',
  'skill-creator',
  'ui-ux-pro-max',
] as const

/** Read the two frontmatter fields the skill registry validates. */
function frontmatter(source: string): { name?: string; description?: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/u.exec(source)
  if (match === null) return {}
  const body = match[1]
  const name = /^name:\s*(.+)$/mu.exec(body)?.[1]?.trim().replace(/^["']|["']$/gu, '')
  const description = /^description:\s*(.+)$/mu.exec(body)?.[1]?.trim().replace(/^["']|["']$/gu, '')
  return { name, description }
}

describe('built-in skills', () => {
  const directories = readdirSync(skillsRoot, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)

  it('ships every promised skill', () => {
    for (const name of REQUIRED) expect(directories).toContain(name)
  })

  it('gives every skill a name that matches its directory and a description', () => {
    for (const directory of directories) {
      const source = readFileSync(join(skillsRoot, directory, 'SKILL.md'), 'utf8')
      const { name, description } = frontmatter(source)
      expect(name, `${directory}/SKILL.md name`).toBe(directory)
      expect(description === undefined || description.length === 0, `${directory}/SKILL.md description`).toBe(false)
    }
  })

  it('keeps each instruction file small enough to load on demand', () => {
    for (const directory of directories) {
      const source = readFileSync(join(skillsRoot, directory, 'SKILL.md'), 'utf8')
      expect(source.length, `${directory}/SKILL.md size`).toBeLessThan(200_000)
    }
  })
})
