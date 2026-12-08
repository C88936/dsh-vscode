/**
 * The VS Code Skill catalog route: scope handling, catalog merging, and the
 * structured failures the webview turns into its retry state.
 */
import { describe, expect, it, vi } from 'vitest'
import {
  handleSkillPolicyRoute, handleSkillRoute, type ExtensionSkillRegistry, type SkillPolicy, type SkillPolicyEntry,
  type SkillRouteContext,
} from '../src/host/managed-extensions.ts'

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
 * Build an in-memory disable policy.
 * @param initial - entries the policy starts with.
 * @returns the policy and a reader for its committed list.
 */
function disablePolicy(initial: readonly SkillPolicyEntry[] = []): SkillPolicy & { current: () => readonly SkillPolicyEntry[] } {
  let entries = [...initial]
  return {
    read: () => entries,
    write: (next) => { entries = [...next] },
    apply: (next) => { entries = [...next] },
    current: () => entries,
  }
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
    refreshSkills: () => {},
    policy: disablePolicy(),
    warn,
    ...overrides,
  }
  return { response: await handleSkillRoute(new Request(`http://localhost/${url}`), context), warn }
}

describe('handleSkillRoute', () => {
  it('rescans before reading the catalog when an owner requests a refresh', async () => {
    const refreshSkills = vi.fn()
    const skills = registry([])
    skills.list.mockImplementation(async () => {
      expect(refreshSkills).toHaveBeenCalledTimes(1)
      return [entry('new-skill')]
    })
    const { response } = await request('api/vscode.skills?scope=project&refresh=1', { skills, refreshSkills })
    expect(await response.json()).toContainEqual(entry('new-skill'))
  })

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

describe('handleSkillRoute workspace overview', () => {
  /**
   * Build a registry answering per working directory.
   * @param byCwd - entries keyed by the requested cwd.
   * @returns the registry and the list spy.
   */
  function perCwd(byCwd: Record<string, readonly CatalogEntry[]>): ExtensionSkillRegistry & { list: ReturnType<typeof vi.fn> } {
    const list = vi.fn(async (options?: { cwd?: string }) => [...(byCwd[options?.cwd ?? ''] ?? [])])
    return { list, get: vi.fn(async () => undefined) } as ExtensionSkillRegistry & { list: ReturnType<typeof vi.fn> }
  }

  it('counts user-invocable project Skills for every Workspace and the bound directory', async () => {
    const skills = perCwd({
      'C:/a': [entry('a-skill', true, 'project-dsh'), entry('hidden', false, 'project-dsh'), entry('user-skill', true, 'user-dsh')],
      'C:/b': [],
      'C:/ws': [entry('bound-skill', true, 'project-roo')],
    })
    const { response } = await request('api/vscode.skills?scope=workspaces', {
      skills,
      workspaces: { list: () => [{ path: 'C:/a', title: 'Project A' }, { path: 'C:/b', title: 'Project B' }] },
    })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      workspaces: [
        { path: 'C:/a', title: 'Project A', projectSkills: 1 },
        { path: 'C:/b', title: 'Project B', projectSkills: 0 },
        { path: 'C:/ws', title: 'ws', projectSkills: 1 },
      ],
    })
  })

  it('lists the bound directory once when a Workspace already names it', async () => {
    const skills = perCwd({ 'C:/ws': [entry('bound-skill', true, 'project-dsh')] })
    const { response } = await request('api/vscode.skills?scope=workspaces', {
      skills,
      workspaces: { list: () => [{ path: 'C:/ws', title: 'Bound' }] },
    })
    expect(await response.json()).toEqual({
      workspaces: [{ path: 'C:/ws', title: 'Bound', projectSkills: 1 }],
    })
  })

  it('keeps the other counts when one Workspace cannot be read', async () => {
    const list = vi.fn(async (options?: { cwd?: string }) => {
      if (options?.cwd === 'C:/broken') throw new Error('permission denied')
      return [entry('a-skill', true, 'project-dsh')]
    })
    const { response, warn } = await request('api/vscode.skills?scope=workspaces', {
      skills: { list, get: vi.fn(async () => undefined) } as ExtensionSkillRegistry,
      workspaces: { list: () => [{ path: 'C:/broken', title: 'Broken' }, { path: 'C:/a', title: 'Project A' }] },
    })
    expect(await response.json()).toEqual({
      workspaces: [
        { path: 'C:/broken', title: 'Broken', projectSkills: 0, unreadable: true },
        { path: 'C:/a', title: 'Project A', projectSkills: 1 },
        { path: 'C:/ws', title: 'ws', projectSkills: 1 },
      ],
    })
    expect(warn).toHaveBeenCalledWith('dsh: /api/vscode.skills could not scan C:/broken: permission denied')
  })

  it('rescans before counting when an owner requests a refresh', async () => {
    const refreshSkills = vi.fn()
    const list = vi.fn(async () => {
      expect(refreshSkills).toHaveBeenCalledTimes(1)
      return [entry('a-skill', true, 'project-dsh')]
    })
    const { response } = await request('api/vscode.skills?scope=workspaces&refresh=1', {
      skills: { list, get: vi.fn(async () => undefined) } as ExtensionSkillRegistry,
      refreshSkills,
    })
    expect(await response.json()).toEqual({
      workspaces: [{ path: 'C:/ws', title: 'ws', projectSkills: 1 }],
    })
  })

  it('answers the overview with a structured 503 before the registry mounts', async () => {
    const { response } = await request('api/vscode.skills?scope=workspaces', { skills: undefined })
    expect(response.status).toBe(503)
  })
})
describe('handleSkillRoute disabled entries', () => {
  it('lists runtime-disabled skills flagged for the page switch', async () => {
    const skills: ExtensionSkillRegistry = {
      list: async () => [entry('a-skill')],
      get: async () => undefined,
      snapshot: async () => ({ skills: [{ ...entry('a-skill'), root: 'C:/repo/.dsh/skills', disabled: true }] }),
    }
    const { response } = await request('api/vscode.skills?cwd=&scope=global', { skills, localSkills: registry([]) })
    const items = await response.json() as { name: string; disabled?: boolean }[]
    expect(items.find(item => item.name === 'a-skill')?.disabled).toBe(true)
  })

  it('counts disabled project skills so a Workspace stays selectable', async () => {
    const skills: ExtensionSkillRegistry = {
      list: async () => [],
      get: async () => undefined,
      snapshot: async (options) => ({ skills: options?.cwd === 'C:/ws' ? [] : [
        { ...entry('a-skill', true, 'project-dsh'), root: 'C:/a/.dsh/skills', disabled: true },
        { ...entry('b-skill', true, 'project-dsh'), root: 'C:/a/.dsh/skills' },
      ] }),
    }
    const { response } = await request('api/vscode.skills?scope=workspaces', {
      skills,
      workspaces: { list: () => [{ path: 'C:/a', title: 'A' }] },
    })
    expect(await response.json()).toEqual({ workspaces: [
      { path: 'C:/a', title: 'A', projectSkills: 2 },
      { path: 'C:/ws', title: 'ws', projectSkills: 0 },
    ] })
  })
})

describe('handleSkillPolicyRoute', () => {
  /**
   * Resolve one policy request.
   * @param method - HTTP method.
   * @param body - JSON body for a POST.
   * @param overrides - context members to replace.
   * @returns the response, the policy, and the warn sink.
   */
  async function policyRequest(
    method: 'GET' | 'POST',
    body?: unknown,
    overrides: Partial<SkillRouteContext> = {},
  ): Promise<{ response: Response; policy: SkillPolicy; warn: ReturnType<typeof vi.fn> }> {
    const warn = vi.fn()
    const policy = overrides.policy ?? disablePolicy()
    const context: SkillRouteContext = {
      cwd: 'C:/ws',
      localSkills: registry([]),
      skills: registry([]),
      refreshSkills: () => {},
      policy,
      warn,
      ...overrides,
    }
    const init: RequestInit = { method }
    if (body !== undefined) init.body = JSON.stringify(body)
    return { response: await handleSkillPolicyRoute(new Request('http://localhost/api/vscode.skills.policy', init), context), policy, warn }
  }

  it('reads the persisted disable list', async () => {
    const { response } = await policyRequest('GET', undefined, {
      policy: disablePolicy([{ root: 'C:/repo/.dsh/skills', name: 'a-skill' }]),
    })
    expect(await response.json()).toEqual({ disabled: [{ root: 'C:/repo/.dsh/skills', name: 'a-skill' }] })
  })

  it('disables and re-enables one skill by its discovery root', async () => {
    const disabled = await policyRequest('POST', { root: 'C:/repo/.dsh/skills', name: 'a-skill', disabled: true })
    expect(await disabled.response.json()).toEqual({ disabled: [{ root: 'C:/repo/.dsh/skills', name: 'a-skill' }] })
    expect(disabled.policy.current()).toEqual([{ root: 'C:/repo/.dsh/skills', name: 'a-skill' }])

    const enabled = await policyRequest('POST', { root: 'C:/repo/.dsh/skills', name: 'a-skill', disabled: false }, {
      policy: disablePolicy([{ root: 'C:/repo/.dsh/skills', name: 'a-skill' }]),
    })
    expect(await enabled.response.json()).toEqual({ disabled: [] })
  })

  it('drops a legacy name-only entry when the skill is re-enabled', async () => {
    const { response, policy } = await policyRequest('POST', { root: 'C:/repo/.dsh/skills', name: 'a-skill', disabled: false }, {
      policy: disablePolicy([{ root: '', name: 'a-skill' }]),
    })
    expect(await response.json()).toEqual({ disabled: [] })
    expect(policy.current()).toEqual([])
  })

  it('rejects a malformed update', async () => {
    for (const body of [{}, { name: 'Bad_Name', root: 'C:/x', disabled: true }, { name: 'a', disabled: 'yes' }, { name: 'a', root: 'relative', disabled: true }]) {
      const { response } = await policyRequest('POST', body)
      expect(response.status).toBe(400)
      expect(await response.json()).toEqual({ error: 'policy-invalid' })
    }
  })

  it('answers 503 before the registry mounts', async () => {
    const { response } = await policyRequest('GET', undefined, { skills: undefined })
    expect(response.status).toBe(503)
  })
})

