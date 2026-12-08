/**
 * Keep VS Code's UNC allowlist in step with the configured update feed.
 *
 * VS Code restricts UNC access unless the host appears in
 * `security.allowedUNCHosts` (or the user confirms a prompt for the host). The
 * intranet feed is a UNC directory, and operators do not configure VS Code
 * security settings, so the extension adds the feed host itself before the first
 * check. A policy-managed machine may refuse the write; the caller logs that and
 * keeps working with the existing setting.
 * @module @deepseek-ai/dsh-vscode/host/update/share-access
 */

/** Minimal configuration surface this module needs, so it stays testable without the extension host. */
export interface ShareHostStore {
  /** Current host entries from `security.allowedUNCHosts`. */
  read(): readonly string[]
  /** Persist the complete new host list. */
  write(hosts: readonly string[]): Promise<void>
  /** Diagnostic sink. */
  log(line: string): void
}

/** What one reconciliation did. */
export type ShareHostOutcome =
  /** The feed is not a UNC path, so no allowlist entry is needed. */
  | 'not-unc'
  /** The host was already allowed. */
  | 'present'
  /** The host was added to the allowlist. */
  | 'added'
  /** The host could not be added; the caller should report it and keep the current settings. */
  | 'failed'

/**
 * Extract the host from a UNC feed path.
 *
 * A UNC path starts with two separators and a host, optionally followed by a
 * share and more path segments. Forward-slash spellings are accepted because a
 * hand-written setting may normalize them.
 * @param feed - configured update feed URL or directory.
 * @returns the host name, or undefined when the feed is not a UNC path.
 */
export function uncHostOf(feed: string): string | undefined {
  const match = /^[\\/]{2}([^\\/]+)/u.exec(feed.trim())
  return match?.[1]
}

/**
 * Add the feed host to VS Code's UNC allowlist unless it is already there.
 *
 * A host may be configured as `host` or as a fully qualified name; comparison is
 * case-insensitive and ignores the surrounding whitespace a hand-edited setting
 * can carry.
 * @param feed - configured update feed URL or directory.
 * @param store - configuration accessors and a diagnostic sink.
 * @returns what the reconciliation did.
 */
export async function ensureShareHostAllowed(feed: string, store: ShareHostStore): Promise<ShareHostOutcome> {
  const host = uncHostOf(feed)
  if (host === undefined || host === '') return 'not-unc'
  const current = store.read().filter(entry => typeof entry === 'string')
  if (current.some(entry => entry.trim().toLowerCase() === host.toLowerCase())) return 'present'
  try {
    await store.write([...current, host])
    store.log(`dsh: added ${host} to security.allowedUNCHosts so the update feed is reachable`)
    return 'added'
  } catch (error) {
    store.log(`dsh: could not add ${host} to security.allowedUNCHosts (${error instanceof Error ? error.message : String(error)}); add it manually to reach the update feed`)
    return 'failed'
  }
}
