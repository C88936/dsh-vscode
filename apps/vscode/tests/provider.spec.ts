/**
 * Private provider routing: the deployment baseline adds the route and the
 * models the endpoint serves, the top overlay names that route to the Models
 * page and refuses the unconfigured placeholder, and a profile edit overrides
 * the baseline instead of being refused.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { composeEntries, loadOverlayPatches } from '@deepseek-ai/dsh-app-boot'
import { providerBasePatch, providerPatch } from '../src/host/provider.ts'
import { PROVIDER_DEFAULTS, providerEnv, UNCONFIGURED_MODEL_ID, type ProviderSettings } from '../src/host/settings.ts'

/** A complete OpenAI-compatible configuration. */
const settings: ProviderSettings = {
  mode: 'openai-compatible',
  route: 'company',
  baseUrl: 'http://llm.lan:8000/v1',
  model: 'company-model',
  apiKeyEnv: 'DSH_LLM_API_KEY',
}

describe('providerBasePatch', () => {
  it('adds an openai-completions route below the profile for every listed model', () => {
    const patch = providerBasePatch(settings, ['company-model', 'company-model-small'], true)
    expect(patch).toContain('api: openai-completions')
    expect(patch).toContain("baseURL: 'http://llm.lan:8000/v1'")
    expect(patch).toContain("apiKeyEnv: 'DSH_LLM_API_KEY'")
    expect(patch).toContain("          - id: 'company-model'")
    expect(patch).toContain("          - id: 'company-model-small'")
  })

  it('pins the deployment model as the agent default when the route has a credential', () => {
    const patch = providerBasePatch(settings, ['company-model'], true)
    expect(patch).toContain('- id: agent-default-model')
    expect(patch).toContain("provider: 'company'")
    expect(patch).toContain("model: 'company-model'")
  })

  it('leaves the default unpinned when the route has no credential', () => {
    // Pinning a route without a credential makes every new Session fail before
    // the user configured anything, including one who only configured the
    // official provider; the route stays mounted so Models can complete it.
    const patch = providerBasePatch(settings, ['company-model'], false)
    expect(patch).toContain("      company:")
    expect(patch).toContain("          - id: 'company-model'")
    expect(patch).not.toContain('- id: agent-default-model')
    expect(patch).toContain('No agent default is pinned')
  })

  it('declares route defaults and applies the configured output cap to listed models', () => {
    const patch = providerBasePatch({ ...settings, contextWindow: 131_072, maxTokens: 8_192 }, ['a', 'b'], true)
    expect(patch).toContain('defaultContextWindow: 131072')
    expect(patch).toContain('defaultMaxTokens: 8192')
    expect(patch).toContain("          - id: 'a'\n            maxTokens: 8192\n")
    expect(patch).toContain("          - id: 'b'\n            maxTokens: 8192\n")
  })

  it('uses the 1M fallback and leaves the adapter output default on other endpoints', () => {
    const patch = providerBasePatch(settings, ['company-model'], true)
    expect(patch).toContain('defaultContextWindow: 1048576')
    expect(patch).not.toContain('maxTokens')
    expect(patch).not.toContain('defaultMaxTokens')
  })

  it.each([[262_144, 16_384], [256_000, 16_000], [131_072, 8_192]])(
    'sizes an automatic output budget for a %i-token context',
    (contextWindow, budget) => {
      const patch = providerBasePatch({ ...settings, baseUrl: 'http://gateway.example.com:8080/v1/', contextWindow, maxTokens: 0 }, ['a', 'b'], true)
      expect(patch).toContain(`defaultMaxTokens: ${budget}`)
      expect(patch).toContain(`          - id: 'a'\n            maxTokens: ${budget}\n`)
      expect(patch).toContain(`          - id: 'b'\n            maxTokens: ${budget}\n`)
    },
  )

  it('uses the bundled 256K fallback and keeps the advertised limits per model', () => {
    const patch = providerBasePatch({
      ...settings, baseUrl: 'http://gateway.example.com:8080/v1', contextWindow: 0, maxTokens: 0,
    }, ['a', 'b', 'c'], true, [
      { id: 'a', contextWindow: 131_072 },
      { id: 'b', contextWindow: 524_288, maxTokens: 32_768 },
    ])
    expect(patch).toContain('defaultContextWindow: 262144')
    expect(patch).toContain("          - id: 'a'\n            contextWindow: 131072\n            maxTokens: 8192\n")
    expect(patch).toContain("          - id: 'b'\n            contextWindow: 524288\n            maxTokens: 32768\n")
    expect(patch).toContain("          - id: 'c'\n            maxTokens: 16384\n")
  })

  it('uses 1M for the bundled Qwen4 IDs and keeps the 256K route default for other models', () => {
    const bundled = { ...settings, baseUrl: 'http://gateway.example.com:8080/v1' }
    const model = 'your-extra-model-id'
    const qwen4 = [model, 'Qwen4-high', 'Qwen4-low', 'Qwen4-none', 'Qwen4-xhigh']
    const models = [settings.model, 'Qwen3.8-27B-xhigh', ...qwen4]
    const patch = providerBasePatch(bundled, models, true)
    for (const id of qwen4) {
      expect(patch).toContain(`- id: '${id}'\n            contextWindow: 1048576\n            maxTokens: 65536`)
    }
    expect(patch).toContain('defaultContextWindow: 262144')
    expect(patch).toContain("- id: 'Qwen3.8-27B-xhigh'\n            maxTokens: 16384")
    expect(patch).toContain("model: 'company-model'")
    expect(providerBasePatch(bundled, models, true, [{ id: model, contextWindow: 524_288 }]))
      .toContain("- id: 'your-extra-model-id'\n            contextWindow: 524288\n            maxTokens: 32768")
    expect(providerBasePatch(bundled, models, true, [{ id: model, maxTokens: 32_768 }]))
      .toContain("- id: 'your-extra-model-id'\n            contextWindow: 1048576\n            maxTokens: 32768")
    expect(providerBasePatch(settings, models, true)).not.toContain('            contextWindow:')
  })

  it('returns no baseline for the DeepSeek route', () => {
    expect(providerBasePatch({ ...settings, mode: 'deepseek' }, [], false)).toBeUndefined()
  })

  it('lists the marked placeholder while no model is chosen yet', () => {
    // The first-run setup collects the endpoint before any model is known; the
    // baseline must still boot so the Models page can run discovery. The
    // placeholder is not usable for inference, so it is not a pinned default.
    const patch = providerBasePatch({ ...settings, model: '' }, [], false)
    expect(patch).toContain("          - id: 'dsh-unconfigured-model'")
    expect(patch).not.toContain("- id: agent-default-model")
    expect(patch).not.toContain("model: ''")
    expect(patch).not.toContain("- id: ''")
  })

  it('falls back to the deployment model when the listing is empty', () => {
    const patch = providerBasePatch(settings, [], true)
    expect(patch).toContain("          - id: 'company-model'")
    expect(patch).not.toContain('dsh-unconfigured-model')
  })

  it('reads as a valid route with no pinned default when the route has no credential', () => {
    const dir = mkdtempSync(join(tmpdir(), 'dsh-vscode-provider-base-'))
    try {
      const file = join(dir, 'provider-base.patch.yml')
      const patch = providerBasePatch({ ...settings, model: '' }, [], false)
      if (patch === undefined) throw new Error('the OpenAI-compatible route must generate a baseline')
      writeFileSync(file, patch)
      const overlay = loadOverlayPatches('dsh', file)
      const entries = composeEntries([
        { insert: [{ id: 'llm-pi-ai', config: { providers: {} } }, { id: 'agent-default-model', config: { provider: 'deepseek-official', model: 'deepseek-flash' } }] },
        overlay,
      ])
      expect(entries.find(entry => entry.id === 'llm-pi-ai')?.config).toEqual({
        providers: {
          company: {
            api: 'openai-completions',
            baseURL: 'http://llm.lan:8000/v1',
            apiKeyEnv: 'DSH_LLM_API_KEY',
            defaultContextWindow: 1_048_576,
            models: [{ id: UNCONFIGURED_MODEL_ID }],
          },
        },
      })
      // The composition default survives: the deployment route is mounted but not selected.
      expect(entries.find(entry => entry.id === 'agent-default-model')?.config).toEqual({
        provider: 'deepseek-official',
        model: 'deepseek-flash',
      })
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('lets a profile edit replace the baseline route and its model list', () => {
    // The configuration editor persists only when the effective composed config
    // equals the attempted one. The baseline sits below the profile patch, so a
    // Models-page write to the model list is the effective value.
    const dir = mkdtempSync(join(tmpdir(), 'dsh-vscode-provider-'))
    try {
      const file = join(dir, 'provider-base.patch.yml')
      const patch = providerBasePatch(settings, ['company-model'], true)
      if (patch === undefined) throw new Error('the OpenAI-compatible route must generate a baseline')
      writeFileSync(file, patch)
      const baseline = loadOverlayPatches('dsh', file)
      const shipped = {
        insert: [
          { id: 'llm-pi-ai', config: { providers: {} } },
          { id: 'agent-default-model', config: {} },
        ],
      }
      const edited = {
        providers: {
          company: {
            api: 'openai-completions',
            baseURL: 'http://llm.lan:8000/v1',
            apiKeyEnv: 'DSH_LLM_API_KEY',
            models: [{ id: 'company-model', contextWindow: 1_048_576 }, { id: 'company-model-fast' }],
          },
        },
      }
      const profileEdit = [{ id: 'llm-pi-ai', config: edited }]
      const entries = composeEntries([shipped, baseline, profileEdit])
      expect(entries.find(entry => entry.id === 'llm-pi-ai')?.config).toEqual(edited)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('rejects an unusable route, URL, credential name, or limit', () => {
    expect(() => providerBasePatch({ ...settings, route: 'Company Route' }, [], true)).toThrow(/lowercase hyphenated/u)
    expect(() => providerBasePatch({ ...settings, baseUrl: 'not a url' }, [], true)).toThrow(/not a URL/u)
    expect(() => providerBasePatch({ ...settings, baseUrl: '' }, [], true)).toThrow(/endpoint URL is empty/u)
    expect(() => providerBasePatch({ ...settings, baseUrl: 'ftp://llm.lan' }, [], true)).toThrow(/http or https/u)
    expect(() => providerBasePatch({ ...settings, baseUrl: 'http://user:secret@llm.lan/v1' }, [], true)).toThrow(/must not embed credentials/u)
    expect(() => providerBasePatch({ ...settings, apiKeyEnv: 'not a name' }, [], true)).toThrow(/environment name/u)
    expect(() => providerBasePatch({ ...settings, contextWindow: -1 }, [], true)).toThrow(/context window/u)
    expect(() => providerBasePatch({ ...settings, maxTokens: 1.5 }, [], true)).toThrow(/output-token cap/u)
    expect(() => providerBasePatch({ ...settings, maxTokens: -1 }, [], true)).toThrow(/positive integer/u)
  })
})

describe('providerPatch', () => {
  it('names the configured route as the only deployment-owned one on the Models page', () => {
    const patch = providerPatch({ ...settings, route: 'corp-llm' })
    expect(patch).toContain('- id: ui-settings-models')
    expect(patch).toContain("deploymentOwnedRoute: 'corp-llm'")
    // The row patch replaces the shipped overlay's whole config, so the
    // carrier's credential-onboarding choice is restated with the route.
    expect(patch).toContain('credentialOnboarding: false')
    // The route itself belongs to the baseline, not to this overlay.
    expect(patch).not.toContain('- id: llm-pi-ai')
    expect(patch).not.toContain('- id: agent-default-model')
  })

  it('returns no overlay for the DeepSeek route', () => {
    expect(providerPatch({ ...settings, mode: 'deepseek' })).toBeUndefined()
  })

  it('inserts the placeholder gate as a new row when the caller supplies one', () => {
    const gate = { module: 'file:///launch/model-gate.mjs', model: UNCONFIGURED_MODEL_ID }
    const patch = providerPatch({ ...settings, model: '' }, gate)
    // A bare row would only patch an existing entry with that id, so the gate needs an explicit insert list.
    expect(patch).toContain('- insert:')
    expect(patch).toContain('    - id: company-unconfigured-model-gate')
    expect(patch).toContain("      name: 'file:///launch/model-gate.mjs'")
    expect(patch).toContain(`        model: '${UNCONFIGURED_MODEL_ID}'`)
  })

  it('inserts no gate for a real model or when no gate module is supplied', () => {
    const gate = { module: 'file:///launch/model-gate.mjs', model: UNCONFIGURED_MODEL_ID }
    expect(providerPatch(settings, gate)).not.toContain('company-unconfigured-model-gate')
    expect(providerPatch({ ...settings, model: '' })).not.toContain('company-unconfigured-model-gate')
  })

  it('rejects an unusable route, URL, or credential name', () => {
    expect(() => providerPatch({ ...settings, route: 'Company Route' })).toThrow(/lowercase hyphenated/u)
    expect(() => providerPatch({ ...settings, baseUrl: 'not a url' })).toThrow(/not a URL/u)
    expect(() => providerPatch({ ...settings, apiKeyEnv: 'not a name' })).toThrow(/environment name/u)
  })
})

describe('providerEnv', () => {
  it('places the stored key under the configured environment name', () => {
    expect(providerEnv(settings, { llmApiKey: 'lan-key' })).toEqual({ DSH_LLM_API_KEY: 'lan-key' })
  })

  it('exports nothing without a stored key', () => {
    expect(providerEnv(settings, {})).toEqual({})
  })

  it('falls back to the documented defaults for an empty setting', () => {
    expect(PROVIDER_DEFAULTS.route).toBe('company')
    expect(PROVIDER_DEFAULTS.apiKeyEnv).toBe('DSH_LLM_API_KEY')
  })
})
