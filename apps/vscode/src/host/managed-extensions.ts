/** Owner-only Skill catalog routes for the VS Code webview. */
import { basename, isAbsolute, normalize } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import type { HostConnectionHandle } from '@deepseek-ai/dsh-client-connection'

interface Skill {
  readonly name: string
  readonly description: string
  readonly source: string
  readonly path?: string
  readonly root?: string
  readonly disabled?: boolean
  readonly invocation: { readonly userInvocable: boolean }
}

/** Skill catalog methods shared by the Host and the owner-only local catalog. */
export interface ExtensionSkillRegistry {
  /** Read the catalog for the selected workspace. */
  list(options?: { cwd?: string | undefined; includeDisabled?: boolean | undefined }): Promise<Skill[]>
  /** Read the selected entry and its instructions. */
  get(name: string, options?: { cwd?: string | undefined }): Promise<(Skill & { content: string }) | undefined>
  /** Read the catalog and its discovery completeness, optionally including disabled entries. */
  snapshot?(options?: { cwd?: string | undefined; includeDisabled?: boolean | undefined }): Promise<{ skills: Skill[] }>
}

/** One disabled Skill, keyed by the discovery root that owns it. */
export interface SkillPolicyEntry {
  /** Absolute discovery root; empty hides every skill with this name. */
  readonly root: string
  /** Kebab-case skill name. */
  readonly name: string
}

/** Persisted disable list and its application to the live registries. */
export interface SkillPolicy {
  /** Read the persisted list. */
  read(): readonly SkillPolicyEntry[]
  /** Replace the persisted list. */
  write(entries: readonly SkillPolicyEntry[]): void
  /** Apply the list to every live skill registry. */
  apply(entries: readonly SkillPolicyEntry[]): void
}

/** One Workspace the page may scan, as the deployment knows it. */
export interface SkillWorkspace {
  /** Absolute directory the Workspace was registered with. */
  readonly path: string
  /** Display title; the directory's final segment when absent. */
  readonly title?: string
}

/** Project-Skill count for one Workspace, as the scope menu shows it. */
export interface SkillWorkspaceSummary {
  /** Absolute directory the count belongs to. */
  readonly path: string
  /** Display title; the directory's final segment when absent. */
  readonly title: string
  /** User-invocable Skills discovered from this Workspace's project roots. */
  readonly projectSkills: number
  /** Set when this Workspace could not be read, so the page shows it as unavailable. */
  readonly unreadable?: true
}

interface ManagedRoutesOptions {
  readonly cwd: string
  readonly localSkills: ExtensionSkillRegistry
  readonly refreshSkills: () => void
  readonly policy: SkillPolicy
}

/** Upper bound on Workspaces one overview request scans. */
const MAX_SCANNED_WORKSPACES = 64

/** Workspaces scanned at once, so one slow directory cannot serialize the overview. */
const SCAN_CONCURRENCY = 4

/** Services and limits one Skill-catalog request resolves against. */
export interface SkillRouteContext {
  /** Working directory the window bound. */
  readonly cwd: string
  /** The extension's own catalog (global VS Code skill folders). */
  readonly localSkills: ExtensionSkillRegistry
  /** The application's skill registry; undefined before it mounts. */
  readonly skills: ExtensionSkillRegistry | undefined
  /** Invalidate both catalogs before a requested rescan. */
  readonly refreshSkills: () => void
  /** Workspaces the deployment knows, for the scope overview and the `cwd` guard. */
  readonly workspaces?: { list(): readonly SkillWorkspace[] } | undefined
  /** Persisted per-Skill disable list and its live application. */
  readonly policy: SkillPolicy
  /** Diagnostic sink for a failed catalog read. */
  readonly warn: (message: string) => void
}

/**
 * Answer one Skill-catalog request.
 *
 * The caller resolves the registries per request: a composition rebuild can
 * replace them after boot. A failure answers structured JSON and names its
 * cause through `warn`, so the gateway never turns a thrown error into an
 * unclassified response.
 * @param request - the `GET /api/vscode.skills` request.
 * @param context - resolved services, the bound working directory, and the log sink.
 * @returns the catalog, one skill, the Workspace overview, or a structured failure.
 */
export async function handleSkillRoute(request: Request, context: SkillRouteContext): Promise<Response> {
  const { skills } = context
  if (skills === undefined) return Response.json({ error: 'skills-unavailable' }, { status: 503 })
  try {
    const query = new URL(request.url).searchParams
    if (query.get('scope') === 'workspaces') {
      if (query.get('refresh') === '1') context.refreshSkills()
      const scanned = await scanWorkspaces(workspaceRoots(context), skills, context.warn)
      return Response.json({ workspaces: scanned })
    }
    const requestedCwd = query.get('cwd')
    if (requestedCwd && (!isAbsolute(requestedCwd) || !samePath(requestedCwd, context.cwd)
      && context.workspaces?.list().some(item => samePath(item.path, requestedCwd)) !== true)) {
      return Response.json({ error: 'workspace-not-found' }, { status: 404 })
    }
    const cwd = query.get('scope') === 'global' ? undefined : requestedCwd || context.cwd
    const name = query.get('name')
    if (name === null) {
      if (query.get('refresh') === '1') context.refreshSkills()
      const catalog = new Map((await listWithDisabled(skills, cwd)).map(item => [item.name, item]))
      for (const item of await listWithDisabled(context.localSkills, cwd)) catalog.set(item.name, item)
      return Response.json([...catalog.values()].filter(item => item.invocation.userInvocable))
    }
    const item = await context.localSkills.get(name, { cwd }) ?? await skills.get(name, { cwd })
    return item?.invocation.userInvocable === true ? Response.json(item) : Response.json({ error: 'skill-not-found' }, { status: 404 })
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    context.warn(`dsh: /api/vscode.skills failed: ${reason}`)
    return Response.json({ error: 'skills-failed', detail: reason }, { status: 500 })
  }
}

/**
 * Directories the overview scans: every registered Workspace, newest first, plus
 * the window's bound directory when no Workspace names it.
 * @param context - request context carrying the bound directory and Workspaces.
 * @returns unique absolute directories, bounded by {@link MAX_SCANNED_WORKSPACES}.
 */
function workspaceRoots(context: SkillRouteContext): SkillWorkspace[] {
  const roots: SkillWorkspace[] = []
  const seen = new Set<string>()
  const remember = (item: SkillWorkspace): void => {
    const key = normalize(item.path).toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    roots.push({ path: item.path, title: item.title ?? basename(item.path) })
  }
  for (const item of context.workspaces?.list() ?? []) remember(item)
  remember({ path: context.cwd })
  return roots.slice(0, MAX_SCANNED_WORKSPACES)
}

/**
 * Count the user-invocable project Skills of every Workspace.
 *
 * Each Workspace fails independently: one unreadable directory keeps the other
 * counts and is reported as `unreadable` for that row alone.
 * @param roots - directories to scan.
 * @param skills - the application's Skill registry.
 * @param warn - diagnostic sink for one failed directory.
 * @returns one summary per root, in the order the roots were supplied.
 */
async function scanWorkspaces(
  roots: readonly SkillWorkspace[],
  skills: ExtensionSkillRegistry,
  warn: (message: string) => void,
): Promise<SkillWorkspaceSummary[]> {
  const summaries: SkillWorkspaceSummary[] = new Array<SkillWorkspaceSummary>(roots.length)
  let next = 0
  const worker = async (): Promise<void> => {
    while (next < roots.length) {
      const index = next++
      const root = roots[index]!
      const title = root.title ?? basename(root.path)
      try {
        const catalog = await listWithDisabled(skills, root.path)
        summaries[index] = {
          path: root.path,
          title,
          projectSkills: catalog.filter(item => item.invocation.userInvocable && item.source.startsWith('project-')).length,
        }
      } catch (error) {
        warn(`dsh: /api/vscode.skills could not scan ${root.path}: ${error instanceof Error ? error.message : String(error)}`)
        summaries[index] = { path: root.path, title, projectSkills: 0, unreadable: true }
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(SCAN_CONCURRENCY, roots.length) }, worker))
  return summaries
}

/**
 * Mount the owner-only Skill routes and release them with the Host.
 *
 * The route waits for the Host's connection service, so a window that connects
 * after boot still reaches a registered route instead of a 404 body the bridge
 * cannot classify.
 *
 * MCP servers are not handled here: the composition mounts
 * `@deepseek-ai/dsh-mcp-manager`, which owns server lifecycle, credentials and
 * the settings editor.
 * @param ctx Host Cordis context.
 * @param options Working directory and the local Skill catalog.
 */
export function registerManagedExtensions(ctx: Context, options: ManagedRoutesOptions): void {
  ctx.inject(['connection'], (child) => {
    const connection = child.get('connection') as HostConnectionHandle | undefined
    if (connection === undefined) return
    const context = (): SkillRouteContext => ({
      cwd: options.cwd,
      localSkills: options.localSkills,
      refreshSkills: options.refreshSkills,
      policy: options.policy,
      // Resolved per request: the registry mounts during boot and a later
      // composition rebuild can replace it.
      skills: child.get('skills') as ExtensionSkillRegistry | undefined,
      workspaces: child.get('workspaceRegistry') as { list(): readonly SkillWorkspace[] } | undefined,
      warn: message => { child.logger.warn(message) },
    })
    child.effect(() => connection.fetch.register({
      path: '/api/vscode.skills', methods: ['GET'], requestBody: 'buffered',
      fetch: async request => await handleSkillRoute(request, context()),
    }), 'vscode: skill catalog route')
    child.effect(() => connection.fetch.register({
      path: '/api/vscode.skills.policy', methods: ['GET', 'POST'], requestBody: 'buffered',
      fetch: async request => await handleSkillPolicyRoute(request, context()),
    }), 'vscode: skill policy route')
  })
}

/**
 * Answer one enable/disable request for a single Skill.
 *
 * The change applies to the live registries immediately: the next model step
 * reads the filtered catalog and publishes a replacement, and named loads
 * refuse the name, so no restart or window reload is involved.
 * @param request - `GET` to read the list, `POST` with `{ root, name, disabled }` to change one entry.
 * @param context - resolved services and the persisted policy.
 * @returns the current disable list, or a structured failure.
 */
export async function handleSkillPolicyRoute(request: Request, context: SkillRouteContext): Promise<Response> {
  if (context.skills === undefined) return Response.json({ error: 'skills-unavailable' }, { status: 503 })
  try {
    if (request.method === 'GET') return Response.json({ disabled: context.policy.read() })
    const update = parsePolicyUpdate(await request.json().catch(() => undefined))
    if (update === undefined) return Response.json({ error: 'policy-invalid' }, { status: 400 })
    const kept = context.policy.read().filter(entry => !policyEntryChanges(entry, update))
    const next: SkillPolicyEntry[] = update.disabled ? [...kept, { root: update.root, name: update.name }] : kept
    context.policy.write(next)
    context.policy.apply(next)
    return Response.json({ disabled: next })
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    context.warn(`dsh: /api/vscode.skills.policy failed: ${reason}`)
    return Response.json({ error: 'policy-failed', detail: reason }, { status: 500 })
  }
}

/** One validated enable/disable request. */
interface PolicyUpdate extends SkillPolicyEntry {
  readonly disabled: boolean
}

/**
 * @param value - parsed request body.
 * @returns the update, or undefined when the body is not addressable.
 */
function parsePolicyUpdate(value: unknown): PolicyUpdate | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined
  const body = value as Record<string, unknown>
  const { name, root, disabled } = body
  if (typeof name !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) return undefined
  if (typeof disabled !== 'boolean') return undefined
  if (root !== undefined && (typeof root !== 'string' || (root !== '' && !isAbsolute(root)))) return undefined
  return { name, root: typeof root === 'string' ? root : '', disabled }
}

/**
 * @param entry - one existing disable entry.
 * @param update - the requested change.
 * @returns whether this entry must be replaced by the request; enabling also drops a legacy name-only entry.
 */
function policyEntryChanges(entry: SkillPolicyEntry, update: PolicyUpdate): boolean {
  if (entry.name !== update.name) return false
  const exact = entry.root === '' || update.root === ''
    ? entry.root === update.root
    : samePath(entry.root, update.root)
  return update.disabled ? exact : exact || entry.root === ''
}

/**
 * Read a catalog including runtime-disabled Skills, so the page can offer the
 * switch that re-enables them.
 * @param skills - registry to read.
 * @param cwd - project directory, or undefined for the global catalog.
 * @returns catalog entries, each flagging `disabled` when the policy hides it.
 */
async function listWithDisabled(skills: ExtensionSkillRegistry, cwd: string | undefined): Promise<readonly Skill[]> {
  if (skills.snapshot === undefined) return await skills.list({ cwd })
  return (await skills.snapshot({ cwd, includeDisabled: true })).skills
}

/**
 * @param left - first path.
 * @param right - second path.
 * @returns whether both name the same path on this platform.
 */
function samePath(left: string, right: string): boolean {
  return process.platform === 'win32'
    ? normalize(left).toLowerCase() === normalize(right).toLowerCase()
    : normalize(left) === normalize(right)
}
