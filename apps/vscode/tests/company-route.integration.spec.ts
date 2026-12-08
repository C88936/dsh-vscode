/**
 * The company route end to end without a GUI: a mock OpenAI-compatible gateway serves discovery and completion, the
 * effective setting is written through the same helper the commands use, the provider overlay is regenerated from
 * that value, and a restart then reaches the endpoint with the selected model.
 */
import { createServer } from 'node:http'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { brandString } from '@deepseek-ai/dsh-brand'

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
  readonly completions: CompletionRequest[]
  close(): Promise<void>
}

interface CompletionRequest {
  model?: string
  max_tokens?: number
  max_completion_tokens?: number
  messages?: unknown[]
}

/**
 * Start the mock gateway.
 * @param models - rows returned by the discovery endpoint.
 * @returns the listening gateway.
 */
async function gateway(models: readonly { id: string; context_window?: number; max_output_tokens?: number }[] = [
  { id: 'listed-model', context_window: 262_144, max_output_tokens: 32_768 },
]): Promise<Gateway> {
  const requests: string[] = []
  const completions: CompletionRequest[] = []
  const server = createServer((request, response) => {
    requests.push(`${request.method ?? ''} ${request.url ?? ''}`)
    if (request.method === 'GET' && request.url === '/v1/models') {
      response.writeHead(200, { 'content-type': 'application/json' })
      response.end(JSON.stringify({ data: models }))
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
        completions.push(JSON.parse(raw) as CompletionRequest)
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
  vi.unstubAllEnvs()
}, 60_000)

const extensionPath = join(import.meta.dirname, '..')

/**
 * Boot the composition with one generated provider baseline and its top overlay.
 * @param storageDir - isolated storage for the launch.
 * @param base - deployment baseline overlay text.
 * @param top - top overlay text.
 * @param workspacePath - optional bound VS Code project.
 * @returns the live application.
 */
async function boot(storageDir: string, base: string, top: string, workspacePath?: string): Promise<Awaited<ReturnType<typeof bootDsh>>> {
  const basePath = join(storageDir, 'provider-base.patch.yml')
  writeFileSync(basePath, base)
  const patchPath = join(storageDir, 'provider.patch.yml')
  writeFileSync(patchPath, top)
  vi.stubEnv('DSH_HOME', join(storageDir, 'home'))
  vi.stubEnv('DSH_AGENTS_HOME', join(storageDir, 'agents-home'))
  vi.stubEnv('DSH_LLM_API_KEY', 'company-test-key')
  const app = await bootDsh({
    extensionPath,
    storageDir,
    overlayPath: join(extensionPath, 'profile', 'vscode.patch.yml'),
    baseOverlayPaths: [basePath],
    extraOverlays: [patchPath],
    ...workspacePath === undefined ? {} : { workspacePath },
    log: () => {},
  })
  disposers.push(async () => { await app.ctx.fiber.dispose() })
  return app
}

describe('company route integration', () => {
  it('starts new Sessions on Qwen4-low and sends its output budget and image input', { timeout: 240_000 }, async () => {
    const mock = await gateway([{ id: 'Qwen4-high' }, { id: 'Qwen4-low' }, { id: 'Qwen3.8-27B-medium' }])
    try {
      const storageDir = mkdtempSync(join(tmpdir(), 'dsh-company-qwen4-'))
      roots.push(storageDir)
      const settings = JSON.parse(readFileSync(join(extensionPath, 'package.json'), 'utf8')).contributes.configuration.properties
      const model = String(settings['dsh.llmModel'].default)
      expect(model).toBe('Qwen4-low')
      const configured = {
        mode: 'openai-compatible' as const,
        route: 'company',
        baseUrl: String(settings['dsh.llmBaseUrl'].default),
        model,
        apiKeyEnv: 'DSH_LLM_API_KEY',
      }
      const discovered = await resolveCompanyModels({
        settings: { ...configured, baseUrl: mock.baseUrl }, apiKey: 'company-test-key',
        cachePath: join(storageDir, 'models.json'), log: () => {},
      })
      expect(discovered.models[0]).toBe('Qwen4-low')
      expect(discovered.models.slice(1).sort()).toEqual(['Qwen3.8-27B-medium', 'Qwen4-high'])
      const baseline = providerBasePatch(configured, discovered.models, true, discovered.catalog)
      if (baseline === undefined) throw new Error('the company route must generate a baseline')
      const app = await boot(storageDir, baseline.replace(configured.baseUrl, mock.baseUrl), providerPatch(configured) ?? '')
      const llm = app.ctx.get('llm') as { resolveModelInfo(provider: string, model: string): Promise<object> } | undefined
      expect(await llm?.resolveModelInfo('company', model)).toMatchObject({
        context: { contextWindow: 1_048_576 }, defaultMaxTokens: 65_536,
      })
      expect(await llm?.resolveModelInfo('company', 'Qwen3.8-27B-medium')).toMatchObject({
        context: { contextWindow: 262_144 }, defaultMaxTokens: 16_384,
      })
      const sessions = app.ctx.get('sessionController')
      if (sessions === undefined) throw new Error('session controller is missing')
      const { sessionId } = await sessions.create({ cwd: storageDir })
      const seen: string[] = []
      app.ctx.on('session/event', (...args: unknown[]) => {
        const session = args[0] as { id?: string } | undefined
        const event = args[1] as { type?: string } | undefined
        if (session?.id === sessionId && event?.type !== undefined) seen.push(event.type)
      })
      const prompted = await sessions.prompt({
        sessionId, requestId: brandString('default-low-test'), mode: 'queue',
        content: [
          { type: 'text', text: 'Describe the pixel in this image.' },
          {
            type: 'image', mediaType: 'image/png', name: 'pixel.png',
            data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1Jr'
              + 'AAAADElEQVQImWNgZGIGAAAOAAeCcsnOAAAAAElFTkSuQmCC',
          },
        ],
      }, new AbortController().signal)
      expect(prompted.accepted).toBe(true)
      await vi.waitFor(() => {
        expect(mock.completions.map(request => request.model), `Session events: ${seen.join(', ')}`).toContain('Qwen4-low')
        expect(seen).toContain('assistant/message')
      }, { timeout: 30_000 })
      const request = mock.completions.find(item => item.model === 'Qwen4-low'
        && JSON.stringify(item.messages ?? []).includes('data:image/png;base64,'))
      expect(request?.max_completion_tokens ?? request?.max_tokens).toBe(65_536)
      expect(JSON.stringify(request?.messages ?? [])).toContain('data:image/png;base64,')
    } finally {
      await mock.close()
    }
  })

  it('loads a project Skill through the owner API and invokes it in a Session', { timeout: 240_000 }, async () => {
    const mock = await gateway()
    try {
      const storageDir = mkdtempSync(join(tmpdir(), 'dsh-project-skills-'))
      roots.push(storageDir)
      const project = join(storageDir, 'project')
      const unsupported = join(project, '.dshskill', 'unsupported-root')
      mkdirSync(unsupported, { recursive: true })
      writeFileSync(join(unsupported, 'SKILL.md'), '---\nname: unsupported-root\ndescription: Outside a scan root.\n---\nDo not load this.\n')
      const settings = {
        mode: 'openai-compatible' as const, route: 'company', baseUrl: mock.baseUrl,
        model: 'listed-model', apiKeyEnv: 'DSH_LLM_API_KEY',
      }
      const app = await boot(storageDir, providerBasePatch(settings, ['listed-model'], true) ?? '', providerPatch(settings) ?? '', project)
      const connection = app.ctx.get('connection')
      const sessions = app.ctx.get('sessionController')
      if (connection === undefined || sessions === undefined) throw new Error('the VS Code connection and session controller are missing')
      const handler = connection.createSharedFetchHandler('/api')
      const skillRequest = (scope: string, name?: string, refresh = false): Promise<Response> => {
        const query = new URLSearchParams({ scope, cwd: scope === 'project' ? project : '' })
        if (name !== undefined) query.set('name', name)
        if (refresh) query.set('refresh', '1')
        return handler.fetch(new Request(`http://localhost/api/vscode.skills?${query}`), connection.browserPeer)
      }
      const before = await skillRequest('project')
      expect(before.status).toBe(200)
      expect(JSON.stringify(await before.json())).not.toContain('unsupported-root')
      expect((await skillRequest('project', 'unsupported-root')).status).toBe(404)

      const instructions = 'Follow the project Skill marker SKILL-ACCEPTANCE-421.'
      for (const [root, name] of [['.dsh/skills', 'project-load-check'], ['.agents/skills', 'shared-agent-check']] as const) {
        const directory = join(project, root, name)
        mkdirSync(directory, { recursive: true })
        writeFileSync(join(directory, 'SKILL.md'), `---\nname: ${name}\ndescription: Verifies workspace discovery.\n---\n${instructions}\n`)
      }
      const catalog = await skillRequest('project', undefined, true)
      expect(await catalog.json()).toEqual(expect.arrayContaining([
        expect.objectContaining({ name: 'project-load-check', source: 'project-dsh' }),
        expect.objectContaining({ name: 'shared-agent-check', source: 'project-agents' }),
      ]))
      expect(await (await skillRequest('project', 'project-load-check')).json()).toMatchObject({
        name: 'project-load-check', content: expect.stringContaining(instructions),
      })
      expect((await skillRequest('global', 'project-load-check')).status).toBe(404)
      expect(await (await skillRequest('global', 'skill-creator')).json()).toMatchObject({ name: 'skill-creator', source: 'bundled' })

      const workspace = app.ctx.get('workspaceRegistry')?.list().find(item => item.path === project)
      if (workspace === undefined) throw new Error('the bound workspace is missing')
      const { sessionId } = await sessions.create({ workspaceId: workspace.id })
      const prompted = await sessions.prompt({
        sessionId, requestId: brandString('project-skill-use'), mode: 'queue',
        content: [{ type: 'text', text: '/project-load-check Run this Skill.' }],
      }, new AbortController().signal)
      expect(prompted.accepted).toBe(true)
      await vi.waitFor(() => {
        expect(mock.completions.some(item => JSON.stringify(item.messages ?? []).includes(instructions))).toBe(true)
      }, { timeout: 30_000 })
    } finally {
      await mock.close()
    }
  })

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
