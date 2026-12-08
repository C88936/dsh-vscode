/**
 * Model ids the deployment baseline lists for the company endpoint.
 *
 * The endpoint's `/models` listing determines the catalog. The deployment's
 * preferred model and the bundled gateway's known model are fallbacks when discovery is unavailable. A listing is reused for
 * {@link MODEL_CACHE_TTL_MS} and covers a launch where the endpoint cannot be
 * read, so neither a temporary gateway outage nor an ordinary restart shrinks
 * the Models page or delays startup with a probe it does not need.
 * @module @deepseek-ai/dsh-vscode/host/company-models
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fetchCompanyModelCatalog, parseCompanyModels, type ListedCompanyModel } from './model-select.ts'
import { COMPANY_QWEN4_MODEL, isBundledCompanyEndpoint } from './provider.ts'
import { companyBaseUrlError, providerModelIdError, type ProviderSettings } from './settings.ts'

/** How long a successful listing is reused for the same endpoint and credential. */
export const MODEL_CACHE_TTL_MS = 15 * 60_000

/** Where one run's model list came from. */
export type CompanyModelSource = 'listed' | 'cache' | 'deployment'

/** What one launch resolved for the baseline. */
export interface CompanyModelResolution {
  /** Model ids to list, deployment model first. */
  readonly models: readonly string[]
  /** Capacity metadata from the same listing. */
  readonly catalog?: readonly ListedCompanyModel[]
  /** Which input produced the list. */
  readonly source: CompanyModelSource
  /** IDs from the previous listing at this endpoint that are no longer available. */
  readonly retiredModels?: readonly string[]
}

/** Inputs for one resolution. */
export interface CompanyModelRequest {
  /** Provider settings captured for this launch. */
  readonly settings: ProviderSettings
  /** Stored endpoint key, when one exists. */
  readonly apiKey: string | undefined
  /** Durable cache of the last listing for one endpoint. */
  readonly cachePath: string
  /** Lists models for the endpoint; injectable for tests. */
  readonly listModels?: (baseUrl: string, apiKey: string | undefined) => Promise<readonly (string | ListedCompanyModel)[]>
  /** Clock used for the cache lifetime; injectable for tests. */
  readonly now?: () => number
  /** Diagnostic sink. */
  readonly log: (line: string) => void
}

/** Cached listing shape. */
interface CachedModels {
  /** Endpoint the listing describes. */
  readonly baseUrl: string
  /** Fingerprint of the credential used to obtain this listing. */
  readonly credentialFingerprint: string
  /** Model ids in listing order. */
  readonly models: readonly string[]
  /** Advertised limits cached with the IDs. */
  readonly catalog?: readonly ListedCompanyModel[]
  /** Epoch milliseconds of the successful listing. */
  readonly fetchedAt: number
  /** Previously discovered IDs to reconcile out of saved profile lists. */
  readonly retiredModels?: readonly string[]
}

/** One usable cache entry. */
interface FreshCache {
  /** Model ids in listing order. */
  readonly models: readonly string[]
  readonly catalog?: readonly ListedCompanyModel[]
  /** Whether the entry is still inside the cache lifetime. */
  readonly fresh: boolean
  /** Whether the current credential can reuse this listing. */
  readonly sameCredential: boolean
  /** Previously discovered IDs absent from this listing. */
  readonly retiredModels: readonly string[]
}

/**
 * Resolve the models one launch lists in the deployment baseline.
 * @param request - provider settings, stored key, cache location, and diagnostics.
 * @returns the ordered ids and the input that produced them.
 */
export async function resolveCompanyModels(request: CompanyModelRequest): Promise<CompanyModelResolution> {
  const { settings, log } = request
  const pinned = validModel(settings.model)
  const nowMs = now(request)
  const credentialFingerprint = createHash('sha256').update(request.apiKey ?? '').digest('hex')
  const cached = readCache(request.cachePath, settings.baseUrl, credentialFingerprint, nowMs, log)
  if (cached?.sameCredential === true && cached.fresh) return cachedResolution(cached, pinned)
  const listed = await listEndpointModels(request)
  if (listed !== undefined) {
    const previousIds = cached === undefined ? [] : [...cached.models, ...cached.retiredModels]
    const models = listed.map(model => model.id)
    const catalog = listed.filter(model => model.contextWindow !== undefined || model.maxTokens !== undefined)
    const capacity = catalog.length === 0 ? {} : { catalog }
    const retiredModels = [...new Set(previousIds)].filter(id => !models.includes(id))
    const retired = retiredModels.length === 0 ? {} : { retiredModels }
    writeCache(request.cachePath, { baseUrl: settings.baseUrl, credentialFingerprint, models, fetchedAt: nowMs, ...capacity, ...retired }, log)
    return { models: order(models, pinned), source: 'listed', ...capacity, ...retired }
  }
  if (cached?.sameCredential === true) return cachedResolution(cached, pinned)
  const models = pinned === undefined ? [] : [pinned]
  if (pinned !== undefined && companyBaseUrlError(settings.baseUrl) === undefined && isBundledCompanyEndpoint(settings.baseUrl)
    && pinned !== COMPANY_QWEN4_MODEL.id) {
    models.push(COMPANY_QWEN4_MODEL.id)
  }
  return {
    models,
    source: 'deployment',
  }
}

/**
 * @param cache - listing for the current endpoint and credential.
 * @param pinned - preferred model when it still appears in the listing.
 * @returns the cached catalog and removals for profile reconciliation.
 */
function cachedResolution(cache: FreshCache, pinned: string | undefined): CompanyModelResolution {
  const { models, catalog, retiredModels } = cache
  return { models: order(models, pinned), source: 'cache', ...catalog === undefined ? {} : { catalog },
    ...retiredModels.length === 0 ? {} : { retiredModels } }
}

/**
 * Ask the endpoint for its listing.
 * @param request - provider settings and optional list implementation.
 * @returns usable models, or undefined when the listing failed or listed none.
 */
async function listEndpointModels(request: CompanyModelRequest): Promise<ListedCompanyModel[] | undefined> {
  const { settings, log } = request
  if (settings.baseUrl.trim() === '') return undefined
  const list = request.listModels ?? fetchCompanyModelCatalog
  let models: readonly (string | ListedCompanyModel)[]
  try {
    models = await list(settings.baseUrl, request.apiKey)
  } catch (error) {
    log(`dsh: the company endpoint model listing failed (${error instanceof Error ? error.message : String(error)})`)
    return undefined
  }
  const usable = models.map(model => typeof model === 'string' ? { id: model } : model).filter(({ id }) => {
    const refusal = providerModelIdError(id)
    if (refusal !== undefined) log(`dsh: dropping listed model ${JSON.stringify(id)}: ${refusal}`)
    return refusal === undefined
  })
  if (usable.length === 0) {
    log('dsh: the company endpoint listed no usable model')
    return undefined
  }
  return usable
}

/**
 * Read the last listing for one endpoint.
 * @param path - cache file path.
 * @param baseUrl - endpoint the current launch targets.
 * @param credentialFingerprint - fingerprint of the current credential.
 * @param nowMs - current epoch milliseconds.
 * @param log - diagnostic sink.
 * @returns the cached ids and freshness, or undefined when the cache is absent, foreign, or unreadable.
 */
function readCache(path: string, baseUrl: string, credentialFingerprint: string, nowMs: number, log: (line: string) => void): FreshCache | undefined {
  if (!existsSync(path)) return undefined
  let parsed: unknown
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    // A truncated cache is regenerable, and the launch still has the deployment model.
    log(`dsh: ignoring the company model cache at ${path}: ${error instanceof Error ? error.message : String(error)}`)
    return undefined
  }
  if (typeof parsed !== 'object' || parsed === null) return undefined
  const { baseUrl: cachedUrl, credentialFingerprint: cachedCredential, models, catalog, fetchedAt, retiredModels } = parsed as Partial<CachedModels>
  if (cachedUrl !== baseUrl || !Array.isArray(models) || typeof fetchedAt !== 'number') return undefined
  const usable = models.filter((id): id is string => typeof id === 'string' && providerModelIdError(id) === undefined)
  if (usable.length === 0) return undefined
  const capacities = parseCompanyModels(catalog).filter(model => usable.includes(model.id))
  return {
    models: usable,
    ...capacities.length === 0 ? {} : { catalog: capacities },
    fresh: nowMs - fetchedAt < MODEL_CACHE_TTL_MS,
    sameCredential: cachedCredential === credentialFingerprint,
    retiredModels: Array.isArray(retiredModels)
      ? retiredModels.filter((id): id is string => typeof id === 'string' && providerModelIdError(id) === undefined)
      : [],
  }
}

/**
 * Store one successful listing.
 * @param path - cache file path.
 * @param cached - endpoint, ids, and listing time.
 * @param log - diagnostic sink.
 */
function writeCache(path: string, cached: CachedModels, log: (line: string) => void): void {
  try {
    mkdirSync(dirname(path), { recursive: true })
    const temporary = `${path}.${String(process.pid)}.tmp`
    writeFileSync(temporary, `${JSON.stringify(cached, undefined, 2)}\n`, { mode: 0o600 })
    renameSync(temporary, path)
  } catch (error) {
    // The baseline already carries this launch's listing; the cache only helps the next launch.
    log(`dsh: could not store the company model cache at ${path}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/**
 * Put the deployment model first without dropping or reordering the rest.
 * @param models - listed or cached ids.
 * @param pinned - the deployment model, when it is usable.
 * @returns the ordered ids.
 */
function order(models: readonly string[], pinned: string | undefined): string[] {
  if (pinned === undefined || !models.includes(pinned)) return [...models]
  return [pinned, ...models.filter(id => id !== pinned)]
}

/**
 * @param value - configured model id.
 * @returns the id when it may be written to the baseline, otherwise undefined.
 */
function validModel(value: string): string | undefined {
  const trimmed = value.trim()
  return trimmed !== '' && providerModelIdError(trimmed) === undefined ? trimmed : undefined
}

/**
 * @param request - the resolution request, which may carry its own clock.
 * @returns the current epoch milliseconds.
 */
function now(request: Partial<Pick<CompanyModelRequest, 'now'>>): number {
  return request.now?.() ?? Date.now()
}
