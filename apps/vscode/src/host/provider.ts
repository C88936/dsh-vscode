/**
 * Provider routing for private, OpenAI-compatible deployments.
 *
 * A company deployment adds one `llm-pi-ai` route that speaks Chat Completions
 * at the configured base URL and lists the models the endpoint serves, with the
 * deployment's declared capacity, and pins one of them as the agent default.
 * Both rows are a deployment baseline below the profile patch
 * ({@link providerBasePatch}), so the Models page can still replace the model
 * list and every capacity. When discovery and the deployment preference both
 * yield no model, a placeholder allows boot for configuration. The top overlay ({@link providerPatch}) names the
 * deployment-owned route to the Models page and refuses that placeholder for
 * inference. The DeepSeek mode generates no baseline, so it owns no route.
 * @module @deepseek-ai/dsh-vscode/host/provider
 */
import { companyBaseUrlError, UNCONFIGURED_MODEL_ID, type ProviderSettings } from './settings.ts'
import type { ListedCompanyModel } from './model-select.ts'

/** Route name grammar: a lowercase hyphenated identifier. */
const ROUTE = /^[a-z][a-z0-9-]*$/u

/** Company gateway whose model catalog supports text and image input. */
const COMPANY_VISION_ENDPOINT = 'http://gateway.example.com:8080/v1'

/** Bundled gateway model with an operator-declared context limit. */
export const COMPANY_QWEN4_MODEL = { id: 'your-extra-model-id', contextWindow: 1_048_576 } as const

/** Gateway IDs that share the bundled Qwen4 context limit. */
const COMPANY_QWEN4_IDS = new Set([COMPANY_QWEN4_MODEL.id, 'qwen4-high', 'qwen4-low', 'qwen4-none', 'qwen4-xhigh'])

/**
 * @param baseUrl - validated API base URL.
 * @returns whether the endpoint is the one bundled for the company deployment.
 */
export function isBundledCompanyEndpoint(baseUrl: string): boolean {
  return new URL(baseUrl.trim()).href.replace(/\/+$/u, '') === COMPANY_VISION_ENDPOINT
}

/** Output cap previously copied into every discovered company model. */
export const LEGACY_COMPANY_OUTPUT_CAP = 128_000

/**
 * Size the automatic output budget against the declared context capacity.
 * @param contextWindow - positive context capacity in tokens.
 * @param modelId - gateway ID when sizing a specific model.
 * @returns the deployment output budget in tokens.
 */
export function companyOutputBudget(contextWindow: number, modelId?: string): number {
  const cap = modelId !== undefined && COMPANY_QWEN4_IDS.has(modelId.toLowerCase()) ? 65_536 : 16_384
  return Math.max(1, Math.min(cap, Math.floor(contextWindow / 16)))
}

/** The module one overlay inserts to refuse placeholder inference, and the id it refuses. */
export interface ProviderGate {
  /** Absolute file URL of the generated gate module. */
  readonly module: string
  /** Model id the gate refuses. */
  readonly model: string
}

/**
 * Build the deployment baseline that adds the private route.
 *
 * The baseline lists every model the deployment resolved for the endpoint,
 * sets the route's capacity defaults and known model input capabilities, and
 * pins the deployment's model as the agent default when the route can answer.
 * A route that has no credential is not pinned, so a profile that never chose a
 * model keeps the composition default and a provider the user did configure
 * still serves; the route itself stays mounted so the Models page can complete
 * it. A deployment with no model yet boots on {@link UNCONFIGURED_MODEL_ID}:
 * the baseline names that placeholder in the route's model list, so the agent
 * composition resolves while the endpoint's real model is still unknown. The
 * placeholder is not a model any endpoint serves, so it is not usable for
 * inference; when a gate module is supplied, the top overlay refuses that id
 * instead of sending it to the endpoint.
 * @param settings - provider configuration.
 * @param models - model ids to list, in display order; empty falls back to the deployment's model.
 * @param companyReady - whether the route has a credential, from {@link companyRouteReady}.
 * @param catalog - optional limits advertised by the same endpoint.
 * @returns the patch document, or undefined for the DeepSeek route.
 * @throws when the route name, URL, credential name, or a model limit is unusable.
 */
export function providerBasePatch(
  settings: ProviderSettings,
  models: readonly string[],
  companyReady: boolean,
  catalog: readonly ListedCompanyModel[] = [],
): string | undefined {
  if (settings.mode === 'deepseek') return undefined
  validateRoute(settings)
  const companyGateway = isBundledCompanyEndpoint(settings.baseUrl)
  const contextWindow = deploymentLimit(settings.contextWindow === 0 ? undefined : settings.contextWindow, 'context window')
    ?? (companyGateway ? 262_144 : 1_048_576)
  const explicitOutput = deploymentLimit(settings.maxTokens === 0 ? undefined : settings.maxTokens, 'output-token cap')
  const maxTokens = explicitOutput ?? (companyGateway ? companyOutputBudget(contextWindow) : undefined)
  const listed = models.length === 0
    ? [settings.model.trim() === '' ? UNCONFIGURED_MODEL_ID : settings.model]
    : [...models]
  const preferred = settings.model.trim()
  const pinned = listed.includes(preferred) ? preferred : listed[0] ?? UNCONFIGURED_MODEL_ID
  const limitsById = new Map(catalog.map(model => [model.id, model]))
  return [
    '# Generated by the DSH extension: the deployment baseline for the private OpenAI-compatible route.',
    '# Applied below the profile patch, so a Models-page edit replaces this route, its model list,',
    '# and every capacity.',
    '- id: llm-pi-ai',
    '  config:',
    '    providers:',
    `      ${settings.route}:`,
    '        api: openai-completions',
    `        baseURL: ${quote(settings.baseUrl)}`,
    `        apiKeyEnv: ${quote(settings.apiKeyEnv)}`,
    ...companyGateway ? ['        defaultInput: [text, image]'] : [],
    `        defaultContextWindow: ${String(contextWindow)}`,
    ...maxTokens === undefined ? [] : [`        defaultMaxTokens: ${String(maxTokens)}`],
    '        models:',
    ...listed.flatMap(id => {
      const limits = limitsById.get(id)
      const deploymentContext = companyGateway && COMPANY_QWEN4_IDS.has(id.toLowerCase())
        ? COMPANY_QWEN4_MODEL.contextWindow
        : undefined
      const context = limits?.contextWindow ?? deploymentContext
      const output = explicitOutput ?? limits?.maxTokens ?? (companyGateway ? companyOutputBudget(context ?? contextWindow, id) : undefined)
      return [
        `          - id: ${quote(id)}`,
        ...context === undefined ? [] : [`            contextWindow: ${String(context)}`],
        ...output === undefined ? [] : [`            maxTokens: ${String(output)}`],
      ]
    }),
    ...companyReady
      ? [
          '# Keeps a fresh profile on the company route instead of the composition',
          '# default (deepseek-official/deepseek-flash).',
          '- id: agent-default-model',
          '  config:',
          `    provider: ${quote(settings.route)}`,
          `    model: ${quote(pinned)}`,
        ]
      // A route without a credential cannot answer, so pinning it would make
      // every new Session fail before the user configured anything.
      : ['# No agent default is pinned: this route has no credential yet.'],
    '',
  ].join('\n')
}

/**
 * Build the top overlay for the private deployment.
 *
 * It names the deployment-owned route to the Models page and, while no model is
 * configured, inserts the placeholder-inference gate. The route config itself
 * belongs in the baseline so the profile can override it.
 * @param settings - provider configuration.
 * @param gate - the placeholder-inference gate to insert, when the caller wrote one.
 * @returns the patch document, or undefined for the DeepSeek route.
 * @throws when the route name, URL, or credential name is unusable.
 */
export function providerPatch(settings: ProviderSettings, gate?: ProviderGate): string | undefined {
  if (settings.mode === 'deepseek') return undefined
  validateRoute(settings)
  return [
    '# Generated by the DSH extension: Models-page facts for the private deployment.',
    '# Only this route is deployment-owned on the Models page; its model list and every',
    '# capacity stay editable there and are saved into the profile above the baseline.',
    '- id: ui-settings-models',
    '  config:',
    '    credentialOnboarding: false',
    `    deploymentOwnedRoute: ${quote(settings.route)}`,
    // A new row needs an explicit `insert:` list: a bare row would only patch an existing entry with that id.
    ...gate === undefined || settings.model.trim() !== ''
      ? []
      : [
          '# The deployment has no model yet: refuse inference for the placeholder instead of',
          '# sending an id no endpoint serves.',
          '- insert:',
          '    - id: company-unconfigured-model-gate',
          `      name: ${quote(gate.module)}`,
          '      config:',
          `        model: ${quote(gate.model)}`,
        ],
    '',
  ].join('\n')
}

/**
 * Check the facts both generated documents share.
 * @param settings - provider configuration.
 * @throws when the route, endpoint, or credential reference is unusable.
 */
function validateRoute(settings: ProviderSettings): void {
  if (!ROUTE.test(settings.route)) {
    throw new Error(`dsh: provider route must be a lowercase hyphenated identifier, got ${JSON.stringify(settings.route)}`)
  }
  const urlError = companyBaseUrlError(settings.baseUrl)
  if (urlError !== undefined) throw new Error(`dsh: ${urlError}`)
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/u.test(settings.apiKeyEnv)) {
    throw new Error(`dsh: credential reference must be an environment name, got ${JSON.stringify(settings.apiKeyEnv)}`)
  }
}

/**
 * Validate one optional model limit.
 * @param value - configured positive integer; undefined leaves the adapter default.
 * @param label - name used in the error.
 * @returns the value, or undefined when the deployment sets none.
 * @throws when a configured value is not a positive integer.
 */
function deploymentLimit(value: number | undefined, label: string): number | undefined {
  if (value === undefined) return undefined
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`dsh: provider model ${label} must be a positive integer, got ${JSON.stringify(value)}`)
  }
  return value
}

/**
 * Quote one YAML scalar.
 * @param value - scalar text.
 * @returns the value as a printable YAML string.
 */
function quote(value: string): string {
  return `'${value.replaceAll("'", "''")}'`
}
