/**
 * The VS Code Skill catalog route: scope handling, catalog merging, and the
 * structured failures the webview turns into its retry state.
 */
import { describe, expect, it, vi } from 'vitest'
import { handleSkillRoute, type ExtensionSkillRegistry, type SkillRouteContext } from '../src/host/managed-extensions.ts'

/** One catalog entry the route may return. */
interface CatalogEntry {
  readonly name: string
  readonly description: string
  readonly source: string
  readonly invocation: { readonly userInvocable: boolean }
}

/**
 * Build one catalog entry.
 * @param name - skill name.
 * @param userInvocable - whether the skill appears in the user-invocable list.
 * @param source - discovery source recorded on the entry.
 * @returns the entry.
 */
function entry(name: string, userInvocable = true, source = 'global'): CatalogEntry {
  return { name, description: `${name} description`, source, invocation: { userInvocable } }
}

/**
 * Build a registry answering from one entry list.
 * @param entries - entries the registry lists, or a function throwing instead.
 * @returns the registry and the list spy.
 */
function registry(entries: readonly CatalogEntry[] | (() => never)): ExtensionSkillRegistry & { list: ReturnType<typeof vi.fn> } {
  const list = vi.fn(async (_options?: { cwd?: string }) => {
    if (typeof entries === 'function') entries()
    return [...(entries as readonly CatalogEntry[])]
  })
  const get = vi.fn(async (name: string) => {
    const found = (entries as readonly CatalogEntry[]).find(item => item.name === name)
    return found === undefined ? undefined : { ...found, content: '# body' }
  })
  return { list, get } as ExtensionSkillRegistry & { list: ReturnType<typeof vi.fn> }
}

/**
 * Resolve one request against a context.
 * @param url - request URL, relative to the deployment root.
 * @param overrides - context members to replace.
 * @returns the response and the warn sink.
 */
async function request(url: string, overrides: Partial<SkillRouteContext> = {}): Promise<{ response: Response; warn: ReturnType<typeof vi.fn> }> {
  const warn = vi.fn()
  const context: SkillRouteContext = {
    cwd: 'C:/ws',
    localSkills: registry([entry('local-skill')]),
    skills: registry([entry('host-skill')]),
    warn,
    ...overrides,
  }
  return { response: await handleSkillRoute(new Request(`http://localhost/${url}`), context), warn }
}

describe('handleSkillRoute', () => {
  it('merges both catalogs for the global scope and keeps user-invocable entries', async () => {
    const { response } = await request('api/vscode.skills?cwd=&scope=global', {
      skills: registry([entry('host-skill'), entry('hidden', false), entry('shared', true, 'global')]),
      localSkills: registry([entry('local-skill'), entry('shared', true, 'project-local')]),
    })
    expect(response.status).toBe(200)
    const items = await response.json() as CatalogEntry[]
    expect(items.map(item => item.name).sort()).toEqual(['host-skill', 'local-skill', 'shared'])
    // The local catalog wins a duplicate name.
    expect(items.find(item => item.name === 'shared')?.source).toBe('project-local')
  })

  it('returns one skill, preferring the local catalog, and refuses a missing or hidden entry', async () => {
    const local = registry([{ ...entry('local-skill'), content: '# local' } as never])
    const { response } = await request('api/vscode.skills?cwd=&scope=global&name=local-skill', { localSkills: local })
    expect(await response.json() as CatalogEntry).toMatchObject({ name: 'local-skill' })

    const missing = await request('api/vscode.skills?cwd=&scope=global&name=nope', {
      skills: registry([entry('host-skill')]),
      localSkills: registry([]),
    })
    expect(missing.response.status).toBe(404)
    expect(await missing.response.json()).toEqual({ error: 'skill-not-found' })

    const hidden = await request('api/vscode.skills?cwd=&scope=global&name=hidden', {
      skills: registry([entry('hidden', false)]),
      localSkills: registry([]),
    })
    expect(hidden.response.status).toBe(404)
  })

  it('answers a structured 503 before the registry mounts', async () => {
    const { response } = await request('api/vscode.skills?cwd=&scope=global', { skills: undefined })
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ error: 'skills-unavailable' })
  })

  it('turns a catalog failure into structured JSON and names it in the log', async () => {
    const { response, warn } = await request('api/vscode.skills?cwd=&scope=global', {
      skills: registry(() => { throw new Error('skill filesystem unavailable') }),
    })
    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: 'skills-failed', detail: 'skill filesystem unavailable' })
    expect(warn).toHaveBeenCalledWith('dsh: /api/vscode.skills failed: skill filesystem unavailable')
  })

  it('refuses a project cwd the window did not bind and did not list as a workspace', async () => {
    const relative = await request('api/vscode.skills?cwd=relative/path&scope=project')
    expect(relative.response.status).toBe(404)
    expect(await relative.response.json()).toEqual({ error: 'workspace-not-found' })

    const foreign = await request('api/vscode.skills?cwd=C:/other&scope=project', {
      workspaces: { list: () => [{ path: 'C:/another' }] },
    })
    expect(foreign.response.status).toBe(404)

    const listed = await request('api/vscode.skills?cwd=C:/other&scope=project', {
      workspaces: { list: () => [{ path: 'C:/other' }] },
    })
    expect(listed.response.status).toBe(200)
  })
})
