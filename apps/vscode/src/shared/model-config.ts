/**
 * The model the running application selects, for the status bar and the pre-prompt notice.
 *
 * The launch settings describe the deployment's route; the application's
 * default-model selection is what an Agent actually runs, and a profile can
 * point it at another provider (for example the official DeepSeek route). The
 * status bar reports the live selection and falls back to the deployment
 * settings only before that service exists.
 * @module @deepseek-ai/dsh-vscode/shared/model-config
 */
import type { HostModelConfig } from './host-protocol.ts'

/** The subset of the application's default-model service this module reads. */
interface DefaultModelSelection {
  /** Current provider route and model id. */
  currentSelection(): { readonly provider: string; readonly model: string }
}

/**
 * Read the running application's selected model.
 * @param ctx - running application context; any object that resolves services by name.
 * @returns the route and model the application selects, or undefined before that service is live.
 */
export function liveModelConfig(ctx: { get(name: string): unknown }): HostModelConfig | undefined {
  const defaults = ctx.get('agentDefaultModel') as DefaultModelSelection | undefined
  if (defaults === undefined) return undefined
  const selection = defaults.currentSelection()
  if (selection.provider === '' || selection.model === '') return undefined
  return { provider: selection.provider, model: selection.model, configured: true }
}
