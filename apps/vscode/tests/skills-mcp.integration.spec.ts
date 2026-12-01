/**
 * The Skills catalog and the MCP manager in the real VS Code composition: the
 * route answers from the mounted registries, and the MCP service the tab calls
 * over Remote is mounted.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { bootDsh } from '../src/host/boot.ts'
import { handleSkillRoute } from '../src/host/managed-extensions.ts'

const roots: string[] = []
const disposers: (() => Promise<void>)[] = []
const extensionPath = join(import.meta.dirname, '..')

/** One registry read shape the route consumes. */
interface SkillRegistryLike {
  list(options?: { cwd?: string }): Promise<{ name: string; description: string; source: string; invocation: { userInvocable: boolean } }[]>
  get(name: string, options?: { cwd?: string }): Promise<unknown>
}

afterEach(async () => {
  for (const dispose of disposers.splice(0)) await dispose()
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe('skills and MCP composition', () => {
  it('answers the skill catalog from the mounted registries and mounts the MCP manager', { timeout: 180_000 }, async () => {
    const storageDir = mkdtempSync(join(tmpdir(), 'dsh-skills-mcp-'))
    roots.push(storageDir)
    process.env.DSH_HOME = join(storageDir, 'home')
    const app = await bootDsh({
      extensionPath,
      storageDir,
      overlayPath: join(extensionPath, 'profile', 'vscode.patch.yml'),
      log: () => {},
    })
    disposers.push(async () => { await app.ctx.fiber.dispose() })

    const skills = app.ctx.get('skills') as SkillRegistryLike | undefined
    expect(skills).toBeDefined()
    if (skills === undefined) throw new Error('skills service is missing')

    // The global scope passes no cwd; a registry that rejects that contract
    // would answer 500 here instead of a list.
    const response = await handleSkillRoute(new Request('http://localhost/api/vscode.skills?cwd=&scope=global'), {
      cwd: storageDir,
      localSkills: skills,
      skills,
      warn: message => { throw new Error(message) },
    })
    expect(response.status).toBe(200)
    expect(Array.isArray(await response.json())).toBe(true)

    // The MCP tab reads this service over Remote; without it the tab cannot list servers.
    expect(app.ctx.get('mcpManager')).toBeDefined()
  })
})
