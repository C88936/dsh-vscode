/** Scope derivation for the Skills tab: the global catalog or one Workspace. */

/** Selected catalog scope: the global catalog, or one directory's project roots. */
export type ManagedSkillScope =
  | { readonly kind: 'global' }
  | { readonly kind: 'workspace'; readonly path: string; readonly title: string }

/**
 * Compare two directory paths the way the host's filesystem compares them.
 * @param left - first path.
 * @param right - second path.
 * @param caseSensitive - whether case and backslashes distinguish paths (POSIX) instead of folding (Windows).
 * @returns whether both name the same directory.
 */
export function sameSkillPath(left: string, right: string, caseSensitive: boolean): boolean {
  const normalize = (path: string): string => caseSensitive
    ? path.replace(/\/+$/, '')
    : path.replaceAll('\\', '/').replace(/\/+$/, '').toLowerCase()
  return normalize(left) === normalize(right)
}

/**
 * @param path - absolute directory.
 * @returns the directory's final segment, or the path when it has none.
 */
export function skillPathTitle(path: string): string {
  const segments = path.split(/[/\\]/).filter(Boolean)
  return segments[segments.length - 1] ?? path
}
