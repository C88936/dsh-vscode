/**
 * The action clicking the model status item performs for the running route.
 *
 * The status text and the click both derive from the Host's live configuration,
 * so a running route other than the company endpoint never reaches that
 * endpoint's model listing.
 * @module @deepseek-ai/dsh-vscode/shared/model-action
 */
import type { HostModelConfig } from './host-protocol.ts'

/** What one click on the model status item does. */
export type ModelClickAction =
  | { readonly kind: 'company' }
  | { readonly kind: 'configure' }
  | { readonly kind: 'chat'; readonly model: string }

/**
 * @param config - deployment model configuration the Host answered with.
 * @param companyRoute - route id the company endpoint is published under.
 * @param baseUrl - configured company endpoint, empty when none is set.
 * @returns the action the status item performs.
 */
export function modelClickAction(config: HostModelConfig, companyRoute: string, baseUrl: string): ModelClickAction {
  if (config.provider !== companyRoute) return { kind: 'chat', model: `${config.provider}/${config.model}` }
  return baseUrl === '' ? { kind: 'configure' } : { kind: 'company' }
}
