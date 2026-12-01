/**
 * Host plugin that installs the deterministic shell command guard.
 *
 * The guard is registered with `ctx.tools.guard()`, whose decision cannot be
 * turned back into permission by a later `tools/pre-execute` listener, so a
 * policy change elsewhere in the composition cannot re-open a denied call.
 *
 * @module @deepseek-ai/dsh-shell-guard
 */
import type { Context } from '@deepseek-ai/cordis'
import type { ToolExecution } from '@deepseek-ai/dsh-tools'
import type {} from '@deepseek-ai/dsh-working-directory'
import { evaluate, normalizeConfig, type ShellGuardConfig } from './guard.ts'

/** Row config accepted from `cordis.yml`, validated by `normalizeConfig`. */
export type Config = ShellGuardConfig

/** Loader identity for this plugin row. */
export const name = 'shell-guard'

/** The guard reads tool executions, which the tools service owns. */
export const inject = ['tools']

/**
 * Install the guard for every Agent in this context.
 * @param ctx - plugin context; the registration is disposed with it.
 * @param config - row config, validated by {@link normalizeConfig}.
 */
export function apply(ctx: Context, config: Config = {}): void {
  const normalized = normalizeConfig(config)
  const workingDirectory = ctx.get('workingDirectory')

  /**
   * The calling Session's current directory, when the host exposes the service.
   * A missing service, an Agent-less call, or a disposed Session falls back to the
   * configured roots rather than inventing one.
   * @param exec - frozen execution identity.
   * @returns the Session directory, or undefined when it cannot be read.
   */
  function sessionRootOf(exec: Readonly<ToolExecution>): string | undefined {
    try {
      const session = exec.agent?.session
      if (session === undefined) return undefined
      const directory = workingDirectory?.get(session)
      return typeof directory === 'string' ? directory : undefined
    } catch (error) {
      // A disposed Session or a failing projection must not turn into an allow.
      void error
      return undefined
    }
  }

  const dispose = ctx.tools.guard((exec) => {
    try {
      return evaluate(exec, normalized, sessionRootOf(exec))
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      return `shell-guard could not evaluate this call (${message}); the body did not run. Fix the shell-guard configuration or disable the plugin.`
    }
  })

  ctx.effect(() => dispose)
}
