/** Reconcile a saved Models-page row with the deployment's company route before Host boot. */
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { isMap, isScalar, isSeq, parseDocument, Scalar } from 'yaml'
import { companyOutputBudget, isBundledCompanyEndpoint, LEGACY_COMPANY_OUTPUT_CAP } from './provider.ts'
import { UNCONFIGURED_MODEL_ID } from './settings.ts'

/** Inputs to the company provider reconciliation. */
export interface CompanyProviderReconciliation {
  /** Absolute path of the profile patch file. */
  readonly profilePatchPath: string
  /** Deployment-owned provider name. */
  readonly route: string
  /** Generated deployment patch, including the provider and its model defaults. */
  readonly baseline: string
  /** Size inherited output budgets against each model's context. */
  readonly automaticOutputBudget?: boolean
  /** Models with a server-supplied output limit. */
  readonly advertisedOutputModels?: readonly string[]
  /** IDs withdrawn from the previous discovery at this endpoint. */
  readonly retiredModels: readonly string[]
  /** Whether the deployment route has a credential; only then is its model seeded as the default. */
  readonly companyDefault: boolean
  /** Diagnostic sink. */
  readonly log: (line: string) => void
}

/**
 * Update the saved company provider and discard a default that no longer resolves.
 * Keeps independent providers and explicit model lists while a listed model
 * remains usable. A deployed route's
 * input default also applies to saved models that omit an input declaration.
 * The deployment's model is seeded as the profile default only when the route
 * has a credential, so a profile that never chose a model keeps another
 * provider usable instead of failing on the company route.
 * @param request - deployment patch, profile patch path, and discovery changes.
 * @returns whether the profile patch was rewritten.
 */
export function reconcileCompanyProvider(request: CompanyProviderReconciliation): boolean {
  const { profilePatchPath, route, baseline, automaticOutputBudget, advertisedOutputModels, retiredModels, companyDefault, log } = request
  if (!existsSync(profilePatchPath)) return false
  const deployment = parseDocument(baseline)
  const deploymentProvider = deployment.getIn([0, 'config', 'providers', route], true)
  if (!isMap(deploymentProvider)) throw new Error('The generated company provider patch is missing its provider.')
  const deploymentModels = deploymentProvider.get('models', true)
  if (!isSeq(deploymentModels)) throw new Error('The generated company provider patch is missing its model list.')
  const deploymentById = new Map(deploymentModels.items.map(model => [modelId(model), model]))
  const deploymentIds = new Set(deploymentById.keys())
  const deploymentEndpoint = endpoint(deploymentProvider.get('baseURL'))
  const useCompanyBudget = automaticOutputBudget === true && deploymentEndpoint !== undefined
    && isBundledCompanyEndpoint(deploymentEndpoint)
  const advertisedOutputs = new Set(advertisedOutputModels)
  const deploymentDefault = textOf(deployment.getIn([1, 'config', 'model']))
  const deploymentInput = deploymentProvider.get('defaultInput', true)
  const retired = new Set([UNCONFIGURED_MODEL_ID, ...retiredModels])
  let document
  try {
    document = parseDocument(readFileSync(profilePatchPath, 'utf8'), {
      customTags: [{ tag: 'tag:yaml.org,2002:js', resolve: (value: string) => value }],
    })
  } catch (error) {
    log(`dsh: could not read the profile patch at ${profilePatchPath}: ${error instanceof Error ? error.message : String(error)}`)
    return false
  }
  const parseError = document.errors[0]
  if (parseError !== undefined) {
    log(`dsh: the profile patch at ${profilePatchPath} is not valid YAML: ${parseError.message}`)
    return false
  }
  if (!isSeq(document.contents)) {
    log(`dsh: the profile patch at ${profilePatchPath} is not a YAML sequence`)
    return false
  }

  let changed = false
  let endpointChanged = false
  let available = deploymentIds
  const rows = document.contents.items
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    const row = rows[index]
    if (!isMap(row) || row.has('insert') || textOf(row.get('id')) !== 'llm-pi-ai') continue
    const config = row.get('config', true)
    if (!isMap(config)) continue
    const providers = config.get('providers', true)
    if (!isMap(providers)) {
      config.set('providers', document.createNode({}))
    }
    const providerPath = [index, 'config', 'providers', route]
    const saved = document.getIn(providerPath, true)
    if (!isMap(saved)) {
      // A profile row replaces the entire adapter config, even if it only names a user provider.
      document.setIn(providerPath, deploymentProvider.clone())
      changed = true
      continue
    }
    if (endpoint(saved.get('baseURL')) !== endpoint(deploymentProvider.get('baseURL'))) {
      endpointChanged = true
      if (isMap(providers) && providers.items.length === 1 && config.items.length === 1 && row.items.length === 2) {
        document.delete(index)
      } else {
        document.setIn(providerPath, deploymentProvider.clone())
      }
      changed = true
      continue
    }

    const priorDefaultBudget = saved.get('defaultMaxTokens')
    const carriedLegacyBudget = priorDefaultBudget === LEGACY_COMPANY_OUTPUT_CAP
    for (const field of ['baseURL', 'api', 'apiKeyEnv', 'defaultContextWindow', 'defaultMaxTokens']) {
      const value = deploymentProvider.get(field)
      if (saved.get(field) === value) continue
      if (value === undefined) saved.delete(field)
      else saved.set(field, value)
      changed = true
    }
    if (isSeq(deploymentInput) && JSON.stringify(saved.get('defaultInput')) !== JSON.stringify(deploymentInput)) {
      saved.set('defaultInput', deploymentInput.clone())
      changed = true
    }

    const savedModels = saved.get('models', true)
    if (!isSeq(savedModels)) {
      saved.set('models', deploymentModels.clone())
      changed = true
      continue
    }
    const retained = savedModels.items.filter(item => {
      const id = modelId(item)
      return id === undefined || deploymentIds.has(id) || !retired.has(id)
    })
    if (retained.length !== savedModels.items.length) {
      savedModels.items = retained
      changed = true
    }
    for (const item of retained) {
      if (!isMap(item)) continue
      const id = modelId(item)
      const deployed = deploymentById.get(id)
      if (!isMap(deployed)) continue
      const contextChanged = syncModelLimit(item, 'contextWindow', deployed.get('contextWindow'))
      const savedBudget = item.get('maxTokens')
      const migrateBudget = automaticOutputBudget === true && carriedLegacyBudget && savedBudget === LEGACY_COMPANY_OUTPUT_CAP
        && (useCompanyBudget || (id !== undefined && advertisedOutputs.has(id)))
      const context = item.get('contextWindow') ?? deploymentProvider.get('defaultContextWindow')
      const baseBudget = deployed.get('maxTokens')
      const output = useCompanyBudget && id !== undefined && !advertisedOutputs.has(id)
        && typeof context === 'number' && Number.isSafeInteger(context) && context > 0
        ? companyOutputBudget(context)
        : baseBudget
      const outputChanged = syncModelLimit(item, 'maxTokens', output, migrateBudget)
      if (contextChanged || outputChanged) {
        // YAML flow maps can attach a trailing scalar comment to its neighbor.
        document.contents.flow = row.flow = config.flow = saved.flow = savedModels.flow = item.flow = false
        if (isMap(providers)) providers.flow = false
        changed = true
      }
    }
    const savedIds = new Set(retained.map(modelId).filter(id => id !== undefined))
    if (savedIds.size === 0) {
      saved.set('models', deploymentModels.clone())
      changed = true
      continue
    }
    available = savedIds
  }

  let hasSavedDefault = false
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    const row = rows[index]
    if (!isMap(row) || row.has('insert') || textOf(row.get('id')) !== 'agent-default-model') continue
    const provider = row.getIn(['config', 'provider'])
    const model = row.getIn(['config', 'model'])
    if (provider !== route || (!endpointChanged && typeof model === 'string' && available.has(model))) {
      hasSavedDefault = true
      continue
    }
    document.delete(index)
    changed = true
  }
  const firstAvailable = available.values().next().value
  if (companyDefault && !hasSavedDefault && deploymentDefault !== undefined && !available.has(deploymentDefault) && firstAvailable !== undefined) {
    document.setIn([rows.length], { id: 'agent-default-model', config: { provider: route, model: firstAvailable } })
    changed = true
  }

  if (!changed) return false
  const temporary = join(dirname(profilePatchPath), `.${String(process.pid)}.profile-route.tmp`)
  writeFileSync(temporary, String(document), { mode: 0o600 })
  renameSync(temporary, profilePatchPath)
  log('dsh: reconciled the saved company provider with the deployment and model listing')
  return true
}

/**
 * Track generated values without replacing numeric fields edited by the user.
 * @param model - saved model row.
 * @param key - capacity field.
 * @param next - discovered or inherited value.
 * @param migrate - whether the saved number matches the retired deployment default.
 * @returns whether the row changed.
 */
function syncModelLimit(model: import('yaml').YAMLMap, key: string, next: unknown, migrate = false): boolean {
  const current = model.get(key, true)
  const marker = ' dsh-discovered='
  const generated = isScalar(current) && current.comment === `${marker}${String(current.value)}`
  if (current !== undefined && !generated && !migrate) return false
  if (typeof next !== 'number') return generated || migrate ? model.delete(key) : false
  if (generated && isScalar(current) && current.value === next) return false
  const written = new Scalar(next)
  written.comment = `${marker}${next}`
  model.set(key, written)
  return true
}

/**
 * @param value - parsed YAML node or scalar value.
 * @returns the scalar text, or undefined for any other value.
 */
function textOf(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

/**
 * @param node - YAML model row.
 * @returns its model ID when present.
 */
function modelId(node: unknown): string | undefined {
  const id = isMap(node) ? node.get('id') : undefined
  return typeof id === 'string' ? id : undefined
}

/**
 * @param value - YAML endpoint field.
 * @returns the comparable endpoint.
 */
function endpoint(value: unknown): string | undefined {
  return typeof value === 'string' ? value.trim().replace(/\/+$/u, '') : undefined
}
