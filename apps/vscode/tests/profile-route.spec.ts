/** Effective provider composition after a Models-page save and deployment changes. */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { composeEntries, loadOverlayPatches } from '@deepseek-ai/dsh-app-boot'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { reconcileCompanyProvider } from '../src/host/profile-route.ts'
import { providerBasePatch } from '../src/host/provider.ts'

const baseUrl = 'http://company.test/v1'
const otherProvider = {
  api: 'openai-completions',
  baseURL: 'http://other.test/v1',
  models: [{ id: 'other-model' }],
}
const baseline = providerBasePatch({
  mode: 'openai-compatible',
  route: 'company',
  baseUrl,
  model: 'retired-model',
  apiKeyEnv: 'DSH_LLM_API_KEY',
  contextWindow: 262144,
}, ['active-model', 'new-model'], true) ?? ''

let directory: string
let patchPath: string

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'dsh-vscode-profile-route-'))
  patchPath = join(directory, 'cordis.patch.yml')
  writeFileSync(join(directory, 'baseline.yml'), baseline)
})

afterEach(() => {
  rmSync(directory, { recursive: true, force: true })
})

/**
 * Save a profile with separate company and user providers.
 * @param endpoint - endpoint stored by the earlier editor save.
 */
function saveProfile(endpoint: string): void {
  writeFileSync(patchPath, JSON.stringify([
    { id: 'llm-pi-ai', config: { providers: {
      company: {
        api: 'openai-completions', baseURL: endpoint, apiKeyEnv: 'DSH_LLM_API_KEY',
        models: [
          { id: 'active-model', contextWindow: 65536 },
          { id: 'retired-model' },
          { id: 'manual-model' },
        ],
      },
      other: otherProvider,
    } } },
    { id: 'agent-default-model', config: { provider: 'company', model: 'retired-model' } },
  ]))
}

/** @returns the provider and default rows after loading both patch layers. */
function effectiveConfiguration() {
  return composeEntries([
    { insert: [{ id: 'llm-pi-ai', config: {} }, { id: 'agent-default-model', config: {} }] },
    loadOverlayPatches('dsh', join(directory, 'baseline.yml')),
    loadOverlayPatches('dsh', patchPath),
  ])
}

describe('reconcileCompanyProvider', () => {
  it('keeps the other provider effective when the company endpoint changes', async () => {
    saveProfile('http://previous.test/v1')
    expect(await reconcileCompanyProvider({
      profilePatchPath: patchPath, route: 'company', baseline, retiredModels: [], companyDefault: true, log: () => {},
    })).toBe(true)
    const [providers, agentDefault] = effectiveConfiguration()
    expect(providers?.config).toEqual({ providers: {
      company: {
        api: 'openai-completions', baseURL: baseUrl, apiKeyEnv: 'DSH_LLM_API_KEY',
        defaultContextWindow: 262144,
        models: [{ id: 'active-model' }, { id: 'new-model' }],
      },
      other: otherProvider,
    } })
    expect(agentDefault?.config).toEqual({ provider: 'company', model: 'active-model' })
  })

  it('preserves the saved model list and overrides at the same endpoint', async () => {
    saveProfile(baseUrl)
    const request = {
      profilePatchPath: patchPath, route: 'company', baseline, retiredModels: ['retired-model'], companyDefault: true, log: () => {},
    }
    expect(await reconcileCompanyProvider(request)).toBe(true)
    const [providers, agentDefault] = effectiveConfiguration()
    expect(providers?.config).toMatchObject({ providers: {
      company: {
        defaultContextWindow: 262144,
        models: [{ id: 'active-model', contextWindow: 65536 }, { id: 'manual-model' }],
      },
      other: otherProvider,
    } })
    expect(agentDefault?.config).toEqual({ provider: 'company', model: 'active-model' })
    expect(await reconcileCompanyProvider(request)).toBe(false)
  })

  it('uses a remaining saved model when the deployment default was deleted', async () => {
    const savedModels = [{ id: 'new-model', contextWindow: 65536 }]
    writeFileSync(patchPath, JSON.stringify([
      { id: 'llm-pi-ai', config: { providers: { company: { baseURL: baseUrl, models: savedModels } } } },
    ]))
    const request = { profilePatchPath: patchPath, route: 'company', baseline, retiredModels: [], companyDefault: true, log: () => {} }
    expect(await reconcileCompanyProvider(request)).toBe(true)
    const [providers, agentDefault] = effectiveConfiguration()
    expect(providers?.config).toMatchObject({ providers: { company: { models: savedModels } } })
    expect(agentDefault?.config).toEqual({ provider: 'company', model: 'new-model' })
    expect(await reconcileCompanyProvider(request)).toBe(false)
  })

  it('does not seed a default while the route has no credential', async () => {
    // A route without a credential cannot answer, so neither the launch
    // baseline nor the profile default names it, and the profile keeps whatever
    // provider it configured instead of failing on the company route.
    const unkeyed = providerBasePatch({
      mode: 'openai-compatible', route: 'company', baseUrl, model: 'retired-model',
      apiKeyEnv: 'DSH_LLM_API_KEY', contextWindow: 262144,
    }, ['active-model', 'new-model'], false) ?? ''
    writeFileSync(join(directory, 'unkeyed.yml'), unkeyed)
    writeFileSync(patchPath, JSON.stringify([
      { id: 'llm-pi-ai', config: { providers: { company: { baseURL: baseUrl, models: [{ id: 'new-model' }] } } } },
    ]))
    const request = {
      profilePatchPath: patchPath, route: 'company', baseline: unkeyed, retiredModels: [], companyDefault: false, log: () => {},
    }
    expect(await reconcileCompanyProvider(request)).toBe(true)
    const [providers, agentDefault] = composeEntries([
      { insert: [{ id: 'llm-pi-ai', config: {} }, { id: 'agent-default-model', config: { provider: 'deepseek-official', model: 'deepseek-flash' } }] },
      loadOverlayPatches('dsh', join(directory, 'unkeyed.yml')),
      loadOverlayPatches('dsh', patchPath),
    ])
    expect(providers?.config).toMatchObject({ providers: { company: { models: [{ id: 'new-model' }] } } })
    expect(agentDefault?.config).toEqual({ provider: 'deepseek-official', model: 'deepseek-flash' })
    expect(await reconcileCompanyProvider(request)).toBe(false)
  })

  it('replaces the old inherited company cap using each saved context and keeps explicit overrides', async () => {
    const companyEndpoint = 'http://gateway.example.com:8080/v1'
    const company = {
      baseURL: companyEndpoint,
      defaultMaxTokens: 128_000,
      models: [
        { id: 'active-model', contextWindow: 131_072, maxTokens: 128_000 },
        { id: 'new-model', maxTokens: 24_000 },
        { id: 'manual-model', maxTokens: 128_000 },
      ],
    }
    writeFileSync(patchPath, JSON.stringify([{ id: 'llm-pi-ai', config: { providers: { company, other: otherProvider } } }]))
    const automaticBaseline = providerBasePatch({
      mode: 'openai-compatible', route: 'company', baseUrl: companyEndpoint, model: 'active-model',
      apiKeyEnv: 'DSH_LLM_API_KEY', contextWindow: 262_144, maxTokens: 0,
    }, ['active-model', 'new-model'], true) ?? ''
    const request = {
      profilePatchPath: patchPath, route: 'company', baseline: automaticBaseline,
      automaticOutputBudget: true, retiredModels: [], companyDefault: true, log: () => {},
    }
    expect(await reconcileCompanyProvider(request)).toBe(true)
    expect(effectiveConfiguration()[0]?.config).toMatchObject({ providers: {
      company: {
        defaultMaxTokens: 16_384,
        models: [{ ...company.models[0], maxTokens: 8_192 }, ...company.models.slice(1)],
      },
      other: otherProvider,
    } })
    expect(await reconcileCompanyProvider(request)).toBe(false)
  })

  it('refreshes discovered fields and keeps a manually configured context', async () => {
    saveProfile(baseUrl)
    const request = {
      profilePatchPath: patchPath, route: 'company', baseline: '',
      automaticOutputBudget: true, retiredModels: [], companyDefault: true, log: () => {},
    }
    const patch = (maxTokens: number) => providerBasePatch({
      mode: 'openai-compatible', route: 'company', baseUrl, model: 'active-model',
      apiKeyEnv: 'DSH_LLM_API_KEY', maxTokens: 0,
    }, ['active-model'], true, [{ id: 'active-model', contextWindow: 262_144, maxTokens }]) ?? ''
    expect(await reconcileCompanyProvider({ ...request, baseline: patch(16_384) })).toBe(true)
    expect(await reconcileCompanyProvider({ ...request, baseline: patch(32_768) })).toBe(true)
    expect(await reconcileCompanyProvider({ ...request, baseline: patch(32_768) })).toBe(false)
    expect(effectiveConfiguration()[0]?.config).toMatchObject({ providers: {
      company: { models: [{ id: 'active-model', contextWindow: 65_536, maxTokens: 32_768 }, { id: 'retired-model' }, { id: 'manual-model' }] },
    } })
  })

  it('updates a saved automatic Qwen4 budget and preserves a Qwen4 output override', async () => {
    const companyEndpoint = 'http://gateway.example.com:8080/v1'
    writeFileSync(patchPath, `- id: llm-pi-ai
  config:
    providers:
      company:
        baseURL: ${companyEndpoint}
        models:
          - id: Qwen4-low
            contextWindow: 1048576 # dsh-discovered=1048576
            maxTokens: 16384 # dsh-discovered=16384
          - id: Qwen4-high
            maxTokens: 16384
`)
    const baseline = providerBasePatch({
      mode: 'openai-compatible', route: 'company', baseUrl: companyEndpoint, model: 'Qwen4-low',
      apiKeyEnv: 'DSH_LLM_API_KEY', maxTokens: 0,
    }, ['Qwen4-low', 'Qwen4-high'], true) ?? ''
    const request = {
      profilePatchPath: patchPath, route: 'company', baseline,
      automaticOutputBudget: true, retiredModels: [], companyDefault: true, log: () => {},
    }
    expect(await reconcileCompanyProvider(request)).toBe(true)
    expect(effectiveConfiguration()[0]?.config).toMatchObject({ providers: { company: { models: [
      { id: 'Qwen4-low', contextWindow: 1_048_576, maxTokens: 65_536 },
      { id: 'Qwen4-high', contextWindow: 1_048_576, maxTokens: 16_384 },
    ] } } })
    expect(await reconcileCompanyProvider(request)).toBe(false)
  })

  it('keeps an independent provider when the current company name is absent', async () => {
    writeFileSync(patchPath, JSON.stringify([{ id: 'llm-pi-ai', config: { providers: { other: otherProvider } } }]))
    expect(await reconcileCompanyProvider({
      profilePatchPath: patchPath, route: 'company', baseline, retiredModels: [], companyDefault: true, log: () => {},
    })).toBe(true)
    expect(effectiveConfiguration()[0]?.config).toMatchObject({ providers: {
      company: { baseURL: baseUrl },
      other: otherProvider,
    } })
  })

  it('reports a malformed YAML profile without replacing it', async () => {
    const original = '- id: [unterminated\n'
    writeFileSync(patchPath, original)
    const errors: string[] = []
    expect(await reconcileCompanyProvider({
      profilePatchPath: patchPath, route: 'company', baseline, retiredModels: [], companyDefault: true, log: line => errors.push(line),
    })).toBe(false)
    expect(errors.join('\n')).toContain('not valid YAML')
    expect(readFileSync(patchPath, 'utf8')).toBe(original)
  })
})
