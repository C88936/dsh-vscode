/**
 * The company route end to end without a GUI: a mock OpenAI-compatible gateway serves discovery and completion, the
 * effective setting is written through the same helper the commands use, the provider overlay is regenerated from
 * that value, and a restart then reaches the endpoint with the selected model.
 */
import { createServer } from 'node:http'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'

const native = vi.hoisted(() => ({
  /** Layer values `inspect` reports, keyed by setting name. */
  layers: {} as Record<string, { workspaceValue?: unknown; workspaceFolderValue?: unknown } | undefined>,
  /** Values the fake configuration reads back. */
  values: {} as Record<string, unknown>,
  /** Writes the helper performed, in order. */
  updated: [] as { key: string; value: unknown; target: unknown }[],
  /** The failure an update reports instead of saving. */
  updateFailure: '',
}))

vi.mock('vscode', () => ({
  ConfigurationTarget: { Global: 1, Workspace: 2, WorkspaceFolder: 3 },
  workspace: {
    getConfiguration: () => ({
      inspect: (key: string) => native.layers[key],
      get: (key: string) => native.values[key],
      update: async (key: string, value: unknown, target: unknown) => {
        if (native.updateFailure !== '') throw new Error(native.updateFailure)
        native.updated.push({ key, value, target })
        native.values[key] = value
      },
    }),
  },
}))

import { bootDsh } from '../src/host/boot.ts'
import { resolveCompanyModels } from '../src/host/company-models.ts'
import { writeEffectiveSetting } from '../src/host/configuration.ts'
import { writeModelGate } from '../src/host/model-gate.ts'
import { providerBasePatch, providerPatch } from '../src/host/provider.ts'
import { UNCONFIGURED_MODEL_ID } from '../src/host/settings.ts'

interface AgentHandleLike {
  readonly agent: { followup(message: unknown): void; whenIdle(): Promise<void> }
  dispose(): Promise<void>
}

interface AgentsLike {
  create(options: { sessionId: string; agentOptions: { provider: string; model: string } }): Promise<AgentHandleLike>
}

/** The settings service as the Models page drives it: one ordered path-op write. */
interface SettingsLike {
  mutate(
    ns: string,
    ops: ({ op: 'set'; path: string[]; value: unknown } | { op: 'unset'; path: string[] })[],
  ): Promise<void>
  describe(): { ns: string; value: unknown; base: unknown; user: unknown }[]
}

/** One mock company gateway: model discovery plus one streamed completion. */
interface Gateway {
  readonly baseUrl: string
  /** Request lines the gateway received, in order. */
  readonly requests: string[]
  /** Completion request bodies, decoded. */
  readonly completions: { model?: string }[]
  close(): Promise<void>
}

/**
 * Start the mock gateway.
 * @returns the listening gateway.
 */
async function gateway(): Promise<Gateway> {
  const requests: string[] = []
  const completions: { model?: string }[] = []
  const server = createServer((request, response) => {
    requests.push(`${request.method ?? ''} ${request.url ?? ''}`)
    if (request.method === 'GET' && request.url === '/v1/models') {
      response.writeHead(200, { 'content-type': 'application/json' })
      response.end(JSON.stringify({ data: [{ id: 'listed-model', context_window: 262_144, max_output_tokens: 32_768 }] }))
      return
    }
    if (request.method !== 'POST' || request.url !== '/v1/chat/completions') {
      response.writeHead(404)
      response.end()
      return
    }
    let raw = ''
    request.on('data', (chunk) => { raw += String(chunk) })
    request.on('end', () => {
      try {
        completions.push(JSON.parse(raw) as { model?: string })
      } catch {
        completions.push({})
      }
      response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' })
      const chunk = (delta: object, finish: string | null): string =>
        `data: ${JSON.stringify({ id: 'mock', object: 'chat.completion.chunk', created: 0, model: 'listed-model', choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`
      response.write(chunk({ role: 'assistant', content: 'company route answer' }, null))
      response.write(chunk({}, 'stop'))
      response.end('data: [DONE]\n\n')
    })
  })
  await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', resolve) })
  const address = server.address()
  if (address === null || typeof address === 'string') throw new Error('mock gateway has no port')
  return {
    baseUrl: `http://127.0.0.1:${String(address.port)}/v1`,
    requests,
    completions,
    close: async () => { await new Promise<void>((resolve) => { server.close(() => { resolve() }) }) },
  }
}

const roots: string[] = []
const disposers: (() => Promise<void>)[] = []

afterEach(async () => {
  for (const dispose of disposers.splice(0)) await dispose()
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
  native.layers = {}
  native.values = {}
  native.updated.length = 0
  native.updateFailure = ''
})

const extensionPath = join(import.meta.dirname, '..')

/**
 * Boot the composition with one generated provider baseline and its top overlay.
 * @param storageDir - isolated storage for the launch.
 * @param base - deployment baseline overlay text.
 * @param top - top overlay text.
 * @returns the live application.
 */
async function boot(storageDir: string, base: string, top: string): Promise<Awaited<ReturnType<typeof bootDsh>>> {
  const basePath = join(storageDir, 'provider-base.patch.yml')
  writeFileSync(basePath, base)
  const patchPath = join(storageDir, 'provider.patch.yml')
  writeFileSync(patchPath, top)
  process.env.DSH_HOME = join(storageDir, 'home')
  process.env.DSH_LLM_API_KEY = 'company-test-key'
  const app = await bootDsh({
    extensionPath,
    storageDir,
    overlayPath: join(extensionPath, 'profile', 'vscode.patch.yml'),
    baseOverlayPaths: [basePath],
    extraOverlays: [patchPath],
    log: () => {},
  })
  disposers.push(async () => { await app.ctx.fiber.dispose() })
  return app
}

describe('company route integration', () => {
  it('discovers, saves, and reaches the endpoint with the selected model after a restart', { timeout: 120_000 }, async () => {
    const mock = await gateway()
    try {
      const storageDir = mkdtempSync(join(tmpdir(), 'dsh-company-route-'))
      roots.push(storageDir)
      const unconfigured = {
        mode: 'openai-compatible' as const,
        route: 'company',
        baseUrl: mock.baseUrl,
        model: '',
        apiKeyEnv: 'DSH_LLM_API_KEY',
      }
      const first = await boot(
        storageDir,
        providerBasePatch(unconfigured, [], false) ?? '',
        providerPatch(unconfigured, { module: pathToFileURL(writeModelGate(storageDir)).href, model: UNCONFIGURED_MODEL_ID }) ?? '',
      )

      // Discovery asks the mock gateway and returns its candidates; nothing is auto-selected.
      const llm = first.ctx.get('llm') as {
        discoverModels(settingsNs: string, request: object, signal?: AbortSignal): Promise<{ id: string }[]>
      } | undefined
      if (llm === undefined) throw new Error('llm service is missing')
      const candidates = await llm.discoverModels('llm-pi-ai', { baseURL: mock.baseUrl, api: 'openai-completions', apiKey: 'company-test-key' })
      process.stdout.write(`step: discovery ${JSON.stringify(candidates)}\n`)
      expect(candidates.map(candidate => candidate.id)).toEqual(['listed-model'])
      expect(mock.requests).toContain('GET /v1/models')
      // The placeholder is refused before the user chooses, so no completion was attempted.
      expect(mock.completions).toEqual([])
      expect(native.values.llmModel).toBeUndefined()

      // The explicit choice is written where the runtime reads it.
      await writeEffectiveSetting('llmModel', candidates[0]?.id ?? '')
      expect(native.values.llmModel).toBe('listed-model')
      await first.ctx.fiber.dispose()
      disposers.length = 0

      // The regenerated baseline names that value, and the restarted composition reaches the endpoint with it.
      const configured = {
        mode: 'openai-compatible' as const,
        route: 'company',
        baseUrl: mock.baseUrl,
        model: String(native.values.llmModel),
        apiKeyEnv: 'DSH_LLM_API_KEY',
      }
      const discovered = await resolveCompanyModels({
        settings: configured, apiKey: 'company-test-key', cachePath: join(storageDir, 'models.json'), log: () => {},
      })
      const second = await boot(
        storageDir,
        providerBasePatch(configured, discovered.models, true, discovered.catalog) ?? '',
        providerPatch(configured) ?? '',
      )
      const modelInfo = second.ctx.get('llm') as {
        resolveModelInfo(provider: string, model: string): Promise<object>
      } | undefined
      expect(await modelInfo?.resolveModelInfo('company', 'listed-model')).toMatchObject({
        context: { contextWindow: 262_144 }, defaultMaxTokens: 32_768,
      })
      const agents = second.ctx.get('agents') as AgentsLike | undefined
      if (agents === undefined) throw new Error('agents service is missing')
      const seen: string[] = []
      second.ctx.on('session/event', (...args: unknown[]) => {
        const event = args[1] as { type?: string } | undefined
        if (event?.type !== undefined) seen.push(event.type)
      })
      const handle = await agents.create({
        sessionId: `company-route-${Date.now().toString(36)}`,
        agentOptions: { provider: 'company', model: 'listed-model' },
      })
      handle.agent.followup({
        content: [{ type: 'text', text: 'Answer with the route name.' }],
        source: { kind: 'user' },
      })
      await handle.agent.whenIdle()
      expect(seen).toContain('assistant/message')
      expect(mock.completions.at(-1)?.model).toBe('listed-model')
      await handle.dispose()

      // The Models page saves through the settings service, which applies the
      // path ops to the effective route and then writes the complete config into
      // the profile. The baseline sits below the profile, so the write is
      // accepted instead of being refused as overridden.
      const settings = second.ctx.get('settings') as SettingsLike | undefined
      if (settings === undefined) throw new Error('settings service is missing')
      // The Models page reads the inherited layer: the deployment baseline's
      // models must be visible there even though the profile has no row yet.
      expect(settings.describe().find(row => row.ns === 'llm-pi-ai')?.base)
        .toMatchObject({ providers: { company: { models: [{ id: 'listed-model' }] } } })
      await settings.mutate('llm-pi-ai', [{
        op: 'set',
        path: ['providers', 'company', 'models'],
        value: [{ id: 'listed-model' }, { id: 'manual-model', contextWindow: 1_048_576 }],
      }])
      const saved = readFileSync(join(storageDir, 'profile', 'cordis.patch.yml'), 'utf8')
      expect(saved).toContain('manual-model')
      expect(saved).toContain('1048576')
      // The saved route stays complete: a model-list edit must not drop the
      // endpoint, protocol, or credential reference the deployment supplies.
      expect(saved).toContain('baseURL: http://127.0.0.1')
      expect(saved).toContain('api: openai-completions')
      expect(saved).toContain('apiKeyEnv: DSH_LLM_API_KEY')
      // Resetting the list restores the deployment baseline's models, because
      // the baseline is inherited configuration: the profile row becomes equal
      // to it and is dropped, leaving the baseline's list in effect.
      await settings.mutate('llm-pi-ai', [{ op: 'unset', path: ['providers', 'company', 'models'] }])
      const reset = readFileSync(join(storageDir, 'profile', 'cordis.patch.yml'), 'utf8')
      expect(reset).not.toContain('manual-model')
      expect(reset).not.toContain('llm-pi-ai')
      expect(settings.describe().find(row => row.ns === 'llm-pi-ai')?.value)
        .toMatchObject({ providers: { company: { models: [{ id: 'listed-model' }] } } })
    } finally {
      await mock.close()
    }
  })
})
