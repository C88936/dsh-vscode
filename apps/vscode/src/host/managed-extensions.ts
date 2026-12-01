/** Owner-only Skill catalog routes for the VS Code webview. */
import { isAbsolute, normalize } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import type { HostConnectionHandle } from '@deepseek-ai/dsh-client-connection'

interface Skill {
  readonly name: string
  readonly description: string
  readonly source: string
  readonly path?: string
  readonly invocation: { readonly userInvocable: boolean }
}

/** Skill catalog methods shared by the Host and the owner-only local catalog. */
export interface ExtensionSkillRegistry {
  /** Read the catalog for the selected workspace. */
  list(options?: { cwd?: string | undefined }): Promise<Skill[]>
  /** Read the selected entry and its instructions. */
  get(name: string, options?: { cwd?: string | undefined }): Promise<(Skill & { content: string }) | undefined>
}

interface ManagedRoutesOptions {
  readonly cwd: string
  readonly localSkills: ExtensionSkillRegistry
}

/** Services and limits one Skill-catalog request resolves against. */
export interface SkillRouteContext {
  /** Working directory the window bound. */
  readonly cwd: string
  /** The extension's own catalog (global VS Code skill folders). */
  readonly localSkills: ExtensionSkillRegistry
  /** The application's skill registry; undefined before it mounts. */
  readonly skills: ExtensionSkillRegistry | undefined
  /** Workspaces the deployment knows, for the `cwd` guard. */
  readonly workspaces?: { list(): readonly { path: string }[] } | undefined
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
 * @returns the catalog, one skill, or a structured failure.
 */
export async function handleSkillRoute(request: Request, context: SkillRouteContext): Promise<Response> {
  const { skills } = context
  if (skills === undefined) return Response.json({ error: 'skills-unavailable' }, { status: 503 })
  try {
    const query = new URL(request.url).searchParams
    const requestedCwd = query.get('cwd')
    if (requestedCwd && (!isAbsolute(requestedCwd) || !samePath(requestedCwd, context.cwd)
      && context.workspaces?.list().some(item => samePath(item.path, requestedCwd)) !== true)) {
      return Response.json({ error: 'workspace-not-found' }, { status: 404 })
    }
    const cwd = query.get('scope') === 'global' ? undefined : requestedCwd || context.cwd
    const name = query.get('name')
    if (name === null) {
      const catalog = new Map((await skills.list({ cwd })).map(item => [item.name, item]))
      for (const item of await context.localSkills.list({ cwd })) catalog.set(item.name, item)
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
 * Mount the owner-only Skill route and release it with the Host.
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
    child.effect(() => connection.fetch.register({
      path: '/api/vscode.skills', methods: ['GET'], requestBody: 'buffered',
      fetch: async request => await handleSkillRoute(request, {
        cwd: options.cwd,
        localSkills: options.localSkills,
        // Resolved per request: the registry mounts during boot and a later
        // composition rebuild can replace it.
        skills: child.get('skills') as ExtensionSkillRegistry | undefined,
        workspaces: child.get('workspaceRegistry') as { list(): readonly { path: string }[] } | undefined,
        warn: message => { child.logger.warn(message) },
      }),
    }), 'vscode: skill catalog route')
  })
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
