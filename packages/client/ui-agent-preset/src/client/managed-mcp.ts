/** Parse MCP imports and bind the browser tab to the managed Host profile. */
import type { Context } from '@deepseek-ai/cordis'
import type { ClientRemote, SettingsPathOpView } from '@deepseek-ai/dsh-api-remotes/client'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { ConfigForm } from '@deepseek-ai/dsh-client-ui-settings/client'

type WatchValue = ReturnType<ClientRemote['mcpManager']['watch']> extends AsyncIterable<infer T> ? T : never
type ManagedMcpStatus = { state: 'loading' | 'ready' | 'offline'; rows: WatchValue }
type ManagedMcpSettings = { servers: Record<string, McpEntry> }

interface ManagedMcpFace {
  hooks: {
    mcpStatus: ReturnType<typeof createSnapshotStore<ManagedMcpStatus>>
    mcpConfiguration: ConfigForm<ManagedMcpSettings>
  }
  write: (ops: readonly SettingsPathOpView[], revision: number) => Promise<'saved' | 'conflict' | 'refused'>
  probe: (name: string, signal: AbortSignal) => ReturnType<ClientRemote['mcpManager']['probe']>
  isInherited: (base: unknown, name: string) => boolean
}
/** One live server and its connection status. */
export type ManagedMcpServer = WatchValue[number]
/** The connection fields this editor owns. */
export interface McpEntry {
  transport: 'stdio' | 'streamable-http'
  enabled: boolean
  command?: string
  cwd?: string
  args?: string[]
  env?: Record<string, string>
  url?: string
  headers?: Record<string, string>
}
const namespace = 'mcp-manager'
const namePattern = /^[a-zA-Z0-9_-]{1,32}$/
const reserved = new Set(['__proto__', 'prototype', 'constructor'])
const record = (value: unknown): Record<string, unknown> | undefined =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : undefined
const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string')
const stringMap = (value: unknown): value is Record<string, string> =>
  record(value) !== undefined && Object.values(value as Record<string, unknown>).every(item => typeof item === 'string')
const http = (value: string): boolean => URL.canParse(value) && ['http:', 'https:'].includes(new URL(value).protocol)

/**
 * Check a manager entry name.
 * @param value Candidate server name.
 * @returns Whether the manager may accept it as its profile key.
 */
export function isMcpName(value: string): boolean { return namePattern.test(value) && !reserved.has(value) }

/**
 * Read portable MCP configuration without running any command.
 * @param text Pasted JSON or the selected file's contents.
 * @returns Supported entries as disabled configuration, or undefined for invalid input.
 */
export function parseMcpImport(text: string): [string, McpEntry][] | undefined {
  let input: unknown
  try { input = JSON.parse(text) } catch (error) {
    if (error instanceof SyntaxError) return undefined
    throw error
  }
  const root = record(input)
  const entries = record(root?.mcpServers ?? root?.servers)
  if (entries === undefined || Object.keys(entries).length === 0) return undefined
  const result: [string, McpEntry][] = []
  for (const [name, raw] of Object.entries(entries)) {
    const item = record(raw)
    if (!isMcpName(name) || item === undefined) return undefined
    const { command, cwd, args, env, url, headers, type, transport } = item
    const kind = transport ?? type
    if (transport !== undefined && type !== undefined && transport !== type) return undefined
    const allowed = typeof command === 'string' ? ['command', 'cwd', 'args', 'env'] : ['url', 'headers']
    if (Object.keys(item).some(key => !allowed.includes(key) && !['enabled', 'type', 'transport'].includes(key))) return undefined
    if (typeof command === 'string' && command.trim() !== '' && url === undefined && headers === undefined
      && (kind === undefined || kind === 'stdio') && (cwd === undefined || typeof cwd === 'string')
      && (args === undefined || strings(args)) && (env === undefined || stringMap(env))) {
      result.push([name, { transport: 'stdio', enabled: false, command,
        ...(cwd === undefined ? {} : { cwd }), ...(args === undefined ? {} : { args }), ...(env === undefined ? {} : { env }) }])
    } else if (typeof url === 'string' && http(url) && command === undefined && cwd === undefined && args === undefined
      && env === undefined && (kind === undefined || kind === 'http' || kind === 'streamable-http')
      && (headers === undefined || stringMap(headers))) {
      result.push([name, { transport: 'streamable-http', enabled: false, url, ...(headers === undefined ? {} : { headers }) }])
    } else return undefined
  }
  return result
}

/**
 * Provide profile configuration and connection status from the existing DSH owners.
 * @param ctx Client context with Settings and the MCP manager remotes.
 * @returns A stable injection face, owned by the calling plugin fiber.
 */
export function createManagedMcp(ctx: Context): ManagedMcpFace {
  const form = ctx.configForms.get<ManagedMcpSettings>(namespace)
  const live = createSnapshotStore<ManagedMcpStatus>({ state: 'loading', rows: [] })
  ctx.effect(() => {
    const stream = ctx.remote.$stream<WatchValue>({
      name: 'MCP servers', open: signal => ctx.remote.mcpManager.watch(signal),
      ended: () => new Error('MCP server stream ended'),
      carrierFailed: () => { live.set({ state: 'offline', rows: live.getSnapshot().rows }) },
    })
    const observe = async () => {
      try {
        for await (const item of stream) {
          live.set({ state: 'ready', rows: item.value })
          item.accept()
        }
      } catch (error) {
        live.set({ state: 'offline', rows: live.getSnapshot().rows })
        ctx.logger.warn('MCP server stream ended: %s', error)
      }
    }
    const observing = observe()
    return async () => { await stream.dispose(); await observing }
  }, 'MCP server status')
  return {
    hooks: { mcpStatus: live, mcpConfiguration: form },
    write: async (ops: readonly SettingsPathOpView[], revision: number) => {
      const result = await ctx.remote.settings.mutate(namespace, [...ops], revision)
      if (result.ok) {
        ctx.configForms.describe().acceptView(result.value)
        return 'saved' as const
      }
      return result.error.code === 'settings/conflict' ? 'conflict' as const : 'refused' as const
    },
    probe: (name: string, signal: AbortSignal) => ctx.remote.mcpManager.probe(name, signal),
    isInherited: (base: unknown, name: string) => Object.hasOwn(record(record(base)?.servers) ?? {}, name),
  }
}
