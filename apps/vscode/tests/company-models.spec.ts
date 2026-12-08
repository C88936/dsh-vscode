/**
 * Model resolution for the deployment baseline: a fresh listing is reused, the
 * endpoint is asked again once it expires, the pinned deployment model leads
 * the list, and the last successful answer covers a launch where the listing
 * cannot be read.
 */
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MODEL_CACHE_TTL_MS, resolveCompanyModels } from '../src/host/company-models.ts'
import type { ProviderSettings } from '../src/host/settings.ts'

const NOW = 1_800_000_000_000

const settings: ProviderSettings = {
  mode: 'openai-compatible',
  route: 'company',
  baseUrl: 'http://llm.lan:8000/v1',
  model: 'company-model',
  apiKeyEnv: 'DSH_LLM_API_KEY',
}

let dir: string
let cachePath: string
const lines: string[] = []

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'dsh-vscode-company-models-'))
  cachePath = join(dir, 'provider-models.json')
  lines.length = 0
})

afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

/**
 * Seed the cache file.
 * @param baseUrl - endpoint the entry describes.
 * @param models - cached ids.
 * @param ageMs - how long ago the listing was fetched.
 */
function cache(baseUrl: string, models: string[], ageMs: number): void {
  const credentialFingerprint = createHash('sha256').update('key').digest('hex')
  writeFileSync(cachePath, JSON.stringify({ baseUrl, credentialFingerprint, models, fetchedAt: NOW - ageMs }))
}

describe('resolveCompanyModels', () => {
  it('offers the bundled Qwen4 model when the company gateway has no usable listing', async () => {
    const configured = { ...settings, baseUrl: 'http://gateway.example.com:8080/v1' }
    const request = { settings: configured, apiKey: undefined, cachePath, log: () => {} }
    const result = await resolveCompanyModels({ ...request, listModels: async () => [] })
    expect(result).toEqual({ models: ['company-model', 'your-extra-model-id'], source: 'deployment' })

    const listed = await resolveCompanyModels({ ...request, listModels: async () => ['company-model', 'Qwen4-high'] })
    expect(listed).toEqual({ models: ['company-model', 'Qwen4-high'], source: 'listed' })
  })

  it('keeps advertised model capacities through an offline restart', async () => {
    const input = { settings, apiKey: 'key', cachePath, log: () => {} }
    const catalog = [{ id: 'company-model', contextWindow: 131_072, maxTokens: 8192 }]
    expect(await resolveCompanyModels({
      ...input, listModels: async () => catalog, now: () => NOW,
    })).toMatchObject({ source: 'listed', catalog })
    expect(await resolveCompanyModels({
      ...input, listModels: async () => { throw new Error('offline') }, now: () => NOW + MODEL_CACHE_TTL_MS,
    })).toMatchObject({ source: 'cache', catalog })
  })
  it('lists the endpoint, leads with the pinned deployment model, and caches the answer', async () => {
    const result = await resolveCompanyModels({
      settings,
      apiKey: 'key',
      cachePath,
      listModels: async () => ['alpha', 'company-model', 'beta'],
      now: () => NOW,
      log: line => lines.push(line),
    })
    expect(result).toEqual({ models: ['company-model', 'alpha', 'beta'], source: 'listed' })
    expect(JSON.parse(readFileSync(cachePath, 'utf8'))).toEqual({
      baseUrl: settings.baseUrl,
      credentialFingerprint: createHash('sha256').update('key').digest('hex'),
      models: ['alpha', 'company-model', 'beta'],
      fetchedAt: NOW,
    })
  })

  it('drops ids the deployment would refuse and reports them', async () => {
    const result = await resolveCompanyModels({
      settings,
      apiKey: 'key',
      cachePath,
      listModels: async () => ['ok', 'bad\nid', 'dsh-unconfigured-model'],
      now: () => NOW,
      log: line => lines.push(line),
    })
    expect(result.models).toEqual(['ok'])
    expect(lines.join('\n')).toContain('dsh-unconfigured-model')
  })

  it('reuses a fresh listing without asking the endpoint', async () => {
    cache(settings.baseUrl, ['cached-a', 'cached-b'], MODEL_CACHE_TTL_MS - 1_000)
    const asked: string[] = []
    const result = await resolveCompanyModels({
      settings,
      apiKey: 'key',
      cachePath,
      listModels: async () => { asked.push('called'); return ['new'] },
      now: () => NOW,
      log: line => lines.push(line),
    })
    expect(asked).toEqual([])
    expect(result).toEqual({ models: ['cached-a', 'cached-b'], source: 'cache' })
  })

  it('asks again once the listing expires and replaces it', async () => {
    cache(settings.baseUrl, ['stale'], MODEL_CACHE_TTL_MS + 1_000)
    const result = await resolveCompanyModels({
      settings,
      apiKey: 'key',
      cachePath,
      listModels: async () => ['fresh'],
      now: () => NOW,
      log: line => lines.push(line),
    })
    expect(result).toEqual({ models: ['fresh'], source: 'listed', retiredModels: ['stale'] })
    expect(JSON.parse(readFileSync(cachePath, 'utf8')).models).toEqual(['fresh'])
  })

  it('uses the last listing for the same endpoint when the listing fails', async () => {
    cache(settings.baseUrl, ['cached-a', 'cached-b'], MODEL_CACHE_TTL_MS + 1_000)
    const result = await resolveCompanyModels({
      settings,
      apiKey: 'key',
      cachePath,
      listModels: async () => { throw new Error('offline') },
      now: () => NOW,
      log: line => lines.push(line),
    })
    expect(result).toEqual({ models: ['cached-a', 'cached-b'], source: 'cache' })
  })

  it('queries the same endpoint again after the credential changes', async () => {
    cache(settings.baseUrl, ['old-model'], 0)
    const asked: (string | undefined)[] = []
    const result = await resolveCompanyModels({
      settings,
      apiKey: 'different-key',
      cachePath,
      listModels: async (_url, key) => {
        asked.push(key)
        return ['new-model']
      },
      now: () => NOW,
      log: line => lines.push(line),
    })
    expect(asked).toEqual(['different-key'])
    expect(result).toEqual({ models: ['new-model'], source: 'listed', retiredModels: ['old-model'] })
    expect(readFileSync(cachePath, 'utf8')).not.toContain('different-key')
  })

  it('does not reuse another credential’s listing when refresh fails', async () => {
    cache(settings.baseUrl, ['old-model'], 0)
    const result = await resolveCompanyModels({
      settings,
      apiKey: undefined,
      cachePath,
      listModels: async () => { throw new Error('offline') },
      now: () => NOW,
      log: line => lines.push(line),
    })
    expect(result).toEqual({ models: ['company-model'], source: 'deployment' })
  })

  it('ignores a cache written for another endpoint', async () => {
    cache('http://other.lan/v1', ['stale'], 0)
    const result = await resolveCompanyModels({
      settings,
      apiKey: undefined,
      cachePath,
      listModels: async () => { throw new Error('offline') },
      now: () => NOW,
      log: line => lines.push(line),
    })
    expect(result).toEqual({ models: ['company-model'], source: 'deployment' })
  })

  it('falls back to the deployment model when nothing was ever cached', async () => {
    const result = await resolveCompanyModels({
      settings,
      apiKey: undefined,
      cachePath,
      listModels: async () => { throw new Error('offline') },
      now: () => NOW,
      log: line => lines.push(line),
    })
    expect(result).toEqual({ models: ['company-model'], source: 'deployment' })
  })

  it('lists nothing when no model is pinned and the endpoint cannot be read', async () => {
    const result = await resolveCompanyModels({
      settings: { ...settings, model: '' },
      apiKey: undefined,
      cachePath,
      listModels: async () => { throw new Error('offline') },
      now: () => NOW,
      log: line => lines.push(line),
    })
    expect(result).toEqual({ models: [], source: 'deployment' })
  })

  it('treats an empty listing as a failure and keeps the deployment model', async () => {
    const result = await resolveCompanyModels({
      settings,
      apiKey: 'key',
      cachePath,
      listModels: async () => [],
      now: () => NOW,
      log: line => lines.push(line),
    })
    expect(result).toEqual({ models: ['company-model'], source: 'deployment' })
    expect(lines.join('\n')).toContain('listed no usable model')
  })
})
