/**
 * Deterministic command policy for shell tools.
 *
 * The guard answers one question per call: does this command's own text ask for a
 * bulk delete or a disk/partition change, and if so, does every target it names
 * sit inside a configured workspace root? It never inspects intent and never asks
 * a model, so its result is the same on every run.
 *
 * @module @deepseek-ai/dsh-shell-guard/guard
 */
import { isAbsolute, relative, resolve } from 'node:path'

/** Tool names whose `command` argument this policy reads. */
const DEFAULT_SHELL_TOOLS: readonly string[] = ['pwsh', 'bash', 'shell']

/** Patterns that change disks, partitions, or filesystem structures; always denied. */
const DISK_OPERATIONS: readonly (readonly [RegExp, string])[] = [
  [/\bdiskpart\b/iu, 'diskpart'],
  [/\bformat(?:\.com)?\s+[a-z]:/iu, 'format'],
  [/\bClear-Disk\b/iu, 'Clear-Disk'],
  [/\bInitialize-Disk\b/iu, 'Initialize-Disk'],
  [/\bRemove-Partition\b/iu, 'Remove-Partition'],
  [/\bResize-Partition\b/iu, 'Resize-Partition'],
  [/\bmkfs(?:\.[a-z0-9]+)?\b/iu, 'mkfs'],
  [/\bdd\s+if=/iu, 'dd'],
  [/\bcipher\s+\/w/iu, 'cipher /w'],
]

/**
 * Patterns that delete recursively or in bulk; allowed only inside a workspace root.
 * Each matches the verb alone and proves the dangerous flag with a lookahead, so the
 * text after `match[0]` is exactly the command's argument list in every syntax.
 */
const BULK_DELETIONS: readonly (readonly [RegExp, string])[] = [
  [/\b(?:rd|rmdir)\b(?=[^\n|;&]*\/s\b)/iu, 'rd /s'],
  [/\bdel\b(?=[^\n|;&]*\s\/[a-z]*s[a-z]*\b)/iu, 'del /s'],
  [/\bRemove-Item\b(?=[^\n|;&]*-Recurse\b)/iu, 'Remove-Item -Recurse'],
  [/\b(?:ri|rm|rmdir|erase)\b(?=[^\n|;&]*-Recurse\b)/iu, '-Recurse'],
  [/(?:^|[|;&(]\s*)rm\b(?=\s+-[a-zA-Z]*[rR][a-zA-Z]*\b)/iu, 'rm -r'],
  [/\brm\b(?=\s+--recursive\b)/iu, 'rm --recursive'],
  [/\bfind\b(?=[^\n|;&]*-delete\b)/iu, 'find -delete'],
  [/\bgit\s+clean\b(?=\s+-[a-zA-Z]*[xfd][a-zA-Z]*)/iu, 'git clean'],
]

/** Any verb that deletes, used only to decide whether a network path is being touched. */
const DELETE_VERBS = /\b(?:Remove-Item|del|erase|rd|rmdir|rm)\b|\bgit\s+clean\b/iu

/** Verbs that create or change content, used by `networkPathMode: read-only`. */
const WRITE_VERBS = /\b(?:Set-Content|Add-Content|Clear-Content|Set-Item|Set-ItemProperty|New-Item|New-ItemProperty|Out-File|Copy-Item|Move-Item|Rename-Item|Expand-Archive|Compress-Archive|Export-Csv|Export-Clixml|tee|dd|touch|truncate|mkdir|cp|mv|ln)\b|\bgit\s+(?:add|commit|push|checkout|reset|clean|apply|stash|merge|rebase|rm)\b|>>?/iu

/** Delete verbs whose own targets are inspected for a network path, without requiring `-Recurse`. */
const DELETE_VERB_PATTERNS: readonly RegExp[] = [
  /\bRemove-Item\b/iu,
  /\bdel\b/iu,
  /\berase\b/iu,
  /\b(?:rd|rmdir)\b/iu,
  /\bgit\s+clean\b/iu,
  /\brm\b/iu,
]

/** Command length quoted back in a denial; the full text already sits in the call. */
const COMMAND_QUOTE_LIMIT = 300

/** Raw row configuration accepted from `cordis.yml`. */
export interface ShellGuardConfig {
  /** Whether the policy runs at all; `false` keeps the row mounted but inert. */
  readonly enabled?: boolean
  /** Absolute workspace root that relative targets resolve against; defaults to the process directory. */
  readonly workspaceRoot?: string
  /** Extra absolute roots that count as inside the workspace. */
  readonly additionalRoots?: readonly string[]
  /** Command prefixes exempt from rules other than network-share deletion. */
  readonly allowCommands?: readonly string[]
  /** Tool names whose command text is judged. */
  readonly shellTools?: readonly string[]
  /** Whether network shares are protected from deletion, or from writes too. */
  readonly protectNetworkPaths?: boolean
  /** `no-delete` refuses every delete on a share; `read-only` refuses writes as well. */
  readonly networkPathMode?: 'no-delete' | 'read-only'
  /** Drive letters mapped to network shares, such as `Z`. */
  readonly protectedDriveLetters?: readonly string[]
}

/** Normalized policy every call is evaluated against. */
export interface NormalizedShellGuard {
  /** Whether the policy runs. */
  readonly enabled: boolean
  /** Whether network shares are protected. */
  readonly protectNetworkPaths: boolean
  /** Which share policy applies. */
  readonly networkPathMode: 'no-delete' | 'read-only'
  /** Uppercase drive letters mapped to shares. */
  readonly protectedDriveLetters: ReadonlySet<string>
  /** Effective workspace roots, the configured root first. */
  readonly roots: readonly string[]
  /** Extra roots that survive a Session-directory override. */
  readonly additionalRoots: readonly string[]
  /** Command prefixes exempt from rules other than network-share deletion. */
  readonly allowCommands: readonly string[]
  /** Tool names whose commands are judged. */
  readonly shellTools: readonly string[]
}

/** The execution facts this policy reads. */
export interface GuardedExecution {
  /** Registered tool name. */
  readonly name: string
  /** Parsed tool arguments; shell tools carry `command` or `script`, plus an optional `workdir`. */
  readonly arguments: unknown
  /** Agent on whose behalf the call runs, when the executor supplied one. */
  readonly agent?: { readonly session?: unknown } | undefined
}

/** Classified form of one delete target. */
type TargetClassification =
  | { readonly kind: 'network'; readonly token: string }
  | { readonly kind: 'unresolved'; readonly token: string }
  | { readonly kind: 'broad'; readonly token: string }
  | { readonly kind: 'path'; readonly token: string; readonly absolute: string }

/**
 * Validate one plugin row's config at activation. Misconfiguration fails loud so a
 * typo cannot silently weaken the guard.
 * @param config - raw row config, absent when the row supplies none.
 * @returns the normalized config every call is evaluated against.
 * @throws when a configured field has the wrong type or cannot be resolved.
 */
export function normalizeConfig(config: ShellGuardConfig | undefined): NormalizedShellGuard {
  const raw: ShellGuardConfig = config ?? {}
  const workspaceRoot = raw.workspaceRoot ?? process.cwd()
  if (typeof workspaceRoot !== 'string' || workspaceRoot === '') {
    throw new Error('shell-guard: `workspaceRoot` must be a non-empty absolute path')
  }
  if (!isAbsolute(workspaceRoot)) {
    throw new Error(`shell-guard: \`workspaceRoot\` must be absolute, got ${JSON.stringify(workspaceRoot)}`)
  }
  const additionalRoots = stringList(raw.additionalRoots, 'additionalRoots')
  const allowCommands = stringList(raw.allowCommands, 'allowCommands')
  const shellTools = raw.shellTools === undefined ? [...DEFAULT_SHELL_TOOLS] : stringList(raw.shellTools, 'shellTools')
  if (shellTools.length === 0) throw new Error('shell-guard: `shellTools` must not be empty')
  const driveLetters = stringList(raw.protectedDriveLetters, 'protectedDriveLetters')
  for (const letter of driveLetters) {
    if (!/^[a-zA-Z]:?$/u.test(letter)) {
      throw new Error(`shell-guard: \`protectedDriveLetters\` entries must be a drive letter such as "Z", got ${JSON.stringify(letter)}`)
    }
  }
  return {
    enabled: raw.enabled !== false,
    protectNetworkPaths: raw.protectNetworkPaths !== false,
    networkPathMode: raw.networkPathMode === 'read-only' ? 'read-only' : 'no-delete',
    protectedDriveLetters: new Set(driveLetters.map(letter => (letter[0] ?? '').toUpperCase())),
    roots: [resolve(workspaceRoot), ...additionalRoots.map(root => resolve(root))],
    additionalRoots: additionalRoots.map(root => resolve(root)),
    allowCommands,
    shellTools,
  }
}

/**
 * Read a string array from config, rejecting anything else.
 * @param value - raw configured value.
 * @param field - config field name used in the error.
 * @returns every entry as a non-empty string.
 * @throws when the value is not an array of non-empty strings.
 */
function stringList(value: readonly string[] | undefined, field: string): string[] {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.some(entry => typeof entry !== 'string' || entry === '')) {
    throw new Error(`shell-guard: \`${field}\` must be an array of non-empty strings`)
  }
  return [...value]
}

/**
 * Decide one call.
 * @param exec - the pipeline's frozen execution: `name` plus parsed `arguments`.
 * @param cfg - a {@link normalizeConfig} result.
 * @param sessionRoot - the calling Session's current directory, when the host exposes it.
 * @returns a model-facing denial reason, or `undefined` to leave the call allowed.
 */
export function evaluate(
  exec: GuardedExecution,
  cfg: NormalizedShellGuard,
  sessionRoot?: string,
): string | undefined {
  if (cfg.enabled === false) return undefined
  const toolName = exec.name
  if (!cfg.shellTools.includes(toolName)) return undefined

  const roots = sessionRoot === undefined ? cfg.roots : [resolve(sessionRoot), ...cfg.additionalRoots]
  const args = argumentRecord(exec.arguments)
  const command = typeof args?.['command'] === 'string'
    ? args['command']
    : typeof args?.['script'] === 'string' ? args['script'] : ''
  if (command.trim() === '') return undefined

  const workdir = typeof args?.['workdir'] === 'string' ? args['workdir'] : undefined
  const base = workdir === undefined ? roots[0] ?? resolve('.') : isAbsolute(workdir) ? resolve(workdir) : resolve(roots[0] ?? resolve('.'), workdir)
  const lowered = command.trimStart().toLowerCase()
  if (cfg.allowCommands.some(prefix => lowered.startsWith(prefix.toLowerCase()))) {
    return judgeNetwork(cfg, roots, base, command, false)
  }

  for (const [pattern, label] of DISK_OPERATIONS) {
    if (pattern.test(command)) {
      return deny(roots, 'disk-operation', `"${label}" changes disks, partitions, or filesystem structures`, command)
    }
  }

  const networkDenial = judgeNetwork(cfg, roots, base, command, true)
  if (networkDenial !== undefined) return networkDenial

  for (const [pattern, label] of BULK_DELETIONS) {
    const match = command.match(pattern)
    if (match === null) continue
    return judgeBulkDelete(cfg, roots, workdir, command, match, label)
  }

  return undefined
}

/**
 * Read one tool argument object.
 * @param argumentsValue - parsed tool arguments.
 * @returns the record, or undefined when the call carried none.
 */
function argumentRecord(argumentsValue: unknown): Record<string, unknown> | undefined {
  return typeof argumentsValue === 'object' && argumentsValue !== null && !Array.isArray(argumentsValue)
    ? argumentsValue as Record<string, unknown>
    : undefined
}

/**
 * Judge whether this call touches a network share. Deletion is refused for any
 * delete verb once the share is in play, with or without `-Recurse`, because a
 * single-file delete on a share is just as unrecoverable as a recursive one.
 * Under `networkPathMode: read-only`, write verbs are refused as well.
 * @param cfg - normalized policy.
 * @param roots - effective workspace roots.
 * @param base - directory the command runs in.
 * @param command - complete command text.
 * @param checkWrites - whether to apply the read-only write rule to this call.
 * @returns a denial reason, or undefined to continue.
 */
function judgeNetwork(
  cfg: NormalizedShellGuard,
  roots: readonly string[],
  base: string,
  command: string,
  checkWrites: boolean,
): string | undefined {
  if (cfg.protectNetworkPaths === false) return undefined
  const baseIsShare = isNetworkPath(base) || isProtectedDrive(base, cfg.protectedDriveLetters)

  if (baseIsShare && DELETE_VERBS.test(command)) {
    return deny(roots, 'network-path', `the call runs in the network share ${base}`, command)
  }

  for (const pattern of DELETE_VERB_PATTERNS) {
    for (const match of command.matchAll(new RegExp(pattern, 'giu'))) {
      for (const token of extractTargets(command.slice((match.index ?? 0) + match[0].length))) {
        if (classifyTarget(token, base, cfg).kind === 'network') {
          return deny(roots, 'network-path', `"${token}" names a network share`, command, token)
        }
      }
    }
  }

  if (checkWrites && cfg.networkPathMode === 'read-only' && WRITE_VERBS.test(command)) {
    const token = firstNetworkToken(command)
    if (token !== undefined || baseIsShare) {
      return deny(roots, 'network-write', `the share is read-only for this guard (${token ?? base})`, command, token)
    }
  }

  return undefined
}

/**
 * Find the first whitespace-separated token that names a network share.
 * @param command - complete command text.
 * @returns the token, or undefined when none names a share.
 */
function firstNetworkToken(command: string): string | undefined {
  for (const raw of command.split(/\s+/u)) {
    const token = raw.replace(/^["'`]|["'`]$/gu, '')
    if (isNetworkPath(token)) return token
  }
  return undefined
}

/**
 * Judge one bulk-delete command against the effective roots.
 * @param cfg - normalized policy.
 * @param roots - effective workspace roots.
 * @param workdir - the call's own working directory, when it supplied one.
 * @param command - complete command text.
 * @param match - the verb match that selected this rule.
 * @param label - human-readable rule name.
 * @returns a denial reason, or undefined to allow the call.
 */
function judgeBulkDelete(
  cfg: NormalizedShellGuard,
  roots: readonly string[],
  workdir: string | undefined,
  command: string,
  match: RegExpMatchArray,
  label: string,
): string | undefined {
  const root = roots[0] ?? resolve('.')
  const base = workdir === undefined ? root : isAbsolute(workdir) ? resolve(workdir) : resolve(root, workdir)

  if ((cfg.protectNetworkPaths !== false && isNetworkPath(base)) || isProtectedDrive(base, cfg.protectedDriveLetters)) {
    return deny(roots, 'network-path', `the call runs in the network share ${base}`, command)
  }

  if (!insideAnyRoot(base, roots)) {
    return deny(roots, 'workdir-outside-workspace', `the call runs in ${base}, which is outside the workspace`, command)
  }

  const targets = extractTargets(command.slice((match.index ?? 0) + match[0].length))
  if (targets.length === 0) {
    return deny(roots, 'unresolved-target', `"${label}" names no explicit target, so it acts on its whole scope`, command)
  }

  for (const target of targets) {
    const classified = classifyTarget(target, base, cfg)
    if (classified.kind === 'network') {
      return deny(roots, 'network-path', `"${label}" targets ${target}, which is on a network share`, command, target)
    }
    if (classified.kind === 'unresolved') {
      return deny(roots, 'unresolved-target', `"${label}" targets ${target}, which expands at run time`, command, target)
    }
    if (classified.kind === 'broad') {
      return deny(roots, 'broad-target', `"${label}" targets ${target}, which names a whole root or everything at once`, command, target)
    }
    if (!insideAnyRoot(classified.absolute, roots)) {
      return deny(roots, 'outside-workspace', `"${label}" targets ${classified.absolute}, which is outside the workspace`, command, target, classified.absolute)
    }
  }

  return undefined
}

/**
 * Target tokens of one delete call, given the text after its verb.
 *
 * PowerShell takes targets before its `-Switch` names; cmd and POSIX take them after
 * the leading switches, so each style removes what the other keeps.
 * @param afterVerb - command text after the matched delete verb.
 * @returns the target tokens in order.
 */
function extractTargets(afterVerb: string): string[] {
  const boundary = afterVerb.search(/\|\||&&|;|\|/u)
  const segment = boundary >= 0 ? afterVerb.slice(0, boundary) : afterVerb
  const tokens = segment
    .split(/\s+/u)
    .map(raw => raw.replace(/^["'`]|["'`]$/gu, '').replace(/[,;]+$/u, ''))
    .filter(token => token !== '')

  if (/-Recurse\b/iu.test(segment)) {
    const targets: string[] = []
    for (let index = 0; index < tokens.length; index += 1) {
      const token = tokens[index] ?? ''
      if (/^-/u.test(token)) {
        if (/^-(?:path|literalpath|filter|include|exclude)$/iu.test(token) && tokens[index + 1] !== undefined) {
          targets.push(tokens[index + 1] ?? '')
          index += 1
        }
        continue
      }
      if (/^\/[a-zA-Z]{1,2}$/u.test(token)) continue
      targets.push(token)
    }
    return targets
  }

  let index = 0
  while (index < tokens.length && (/^--?/u.test(tokens[index] ?? '') || /^\/[a-zA-Z]{1,2}$/u.test(tokens[index] ?? ''))) {
    index += 1
  }
  return tokens.slice(index)
}

/**
 * Whether a path names a network share (`\\host\share\…`), including the `\\?\UNC\` long-path form.
 * @param value - path or token.
 * @returns whether it addresses a share.
 */
function isNetworkPath(value: string): boolean {
  if (/^\\\\\?\\UNC\\/iu.test(value)) return true
  return /^(?:\\\\|\/\/)(?![?.][\\/])[^\\/]+[\\/][^\\/]+/u.test(value)
}

/**
 * Whether a token starts with a drive letter configured as network-backed.
 * @param token - path or token.
 * @param letters - configured uppercase drive letters.
 * @returns whether the drive is protected.
 */
function isProtectedDrive(token: string, letters: ReadonlySet<string>): boolean {
  if (letters.size === 0) return false
  const match = /^([a-zA-Z]):/u.exec(token)
  return match !== null && letters.has((match[1] ?? '').toUpperCase())
}

/**
 * Resolve one target token to a concrete absolute path, or report why it cannot be judged.
 * @param token - target token.
 * @param base - directory relative targets resolve against.
 * @param cfg - normalized policy.
 * @returns the classification of the token.
 */
function classifyTarget(token: string, base: string, cfg: NormalizedShellGuard): TargetClassification {
  if (cfg.protectNetworkPaths !== false && isNetworkPath(token)) {
    return { kind: 'network', token }
  }
  if (isProtectedDrive(token, cfg.protectedDriveLetters)) {
    return { kind: 'network', token }
  }
  if (token.startsWith('~') || /%[A-Za-z_]+%/u.test(token) || /\$\{?[A-Za-z_]/u.test(token)) {
    return { kind: 'unresolved', token }
  }
  if (/^(\/|\*|\.|\.\.)$/u.test(token) || /^[a-zA-Z]:[\\/]?$/u.test(token)) {
    return { kind: 'broad', token }
  }
  const wildcard = token.search(/[*?]/u)
  const literal = wildcard === -1 ? token : token.slice(0, wildcard)
  const directory = wildcard === -1 ? literal : literal.replace(/[^\\/]*$/u, '') || '.'
  const absolute = isAbsolute(directory) ? resolve(directory) : resolve(base, directory === '' ? '.' : directory)
  return { kind: 'path', token, absolute }
}

/**
 * Whether `child` sits at or below one of `roots`, case-insensitively on Windows.
 * @param child - absolute path to test.
 * @param roots - workspace roots.
 * @returns whether the path is inside any root.
 */
function insideAnyRoot(child: string, roots: readonly string[]): boolean {
  return roots.some((root) => {
    const path = process.platform === 'win32' ? child.toLowerCase() : child
    const base = process.platform === 'win32' ? root.toLowerCase() : root
    const rel = relative(base, path)
    return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
  })
}

/**
 * Build the model-facing denial reason for one rule hit.
 * @param roots - effective workspace roots.
 * @param rule - stable rule id.
 * @param why - one-sentence explanation.
 * @param command - complete command text.
 * @param target - target token, when one was judged.
 * @param resolved - resolved absolute target, when known.
 * @returns the complete denial reason.
 */
function deny(
  roots: readonly string[],
  rule: string,
  why: string,
  command: string,
  target?: string,
  resolved?: string,
): string {
  const quoted = command.trim().replace(/\s+/gu, ' ')
  const shown = quoted.length > COMMAND_QUOTE_LIMIT ? `${quoted.slice(0, COMMAND_QUOTE_LIMIT)}…` : quoted
  const lines = [
    `shell-guard blocked this call (rule ${rule}).`,
    `command: ${shown}`,
    `why: ${why}`,
  ]
  if (target !== undefined) lines.push(`target: ${target}${resolved === undefined ? '' : ` -> ${resolved}`}`)
  lines.push(`workspace roots: ${roots.join(', ')}`)
  lines.push(rule === 'network-path'
    ? 'network shares are never deleted by this guard, even when the share is listed under `additionalRoots`. '
      + 'Ask the user to remove the file, or make the share read-only for this account; a read or an open is unaffected.'
    : rule === 'network-write'
      ? 'the share is read-only under `networkPathMode: read-only`. Ask the user to make the change; switch the mode '
        + 'to `no-delete` to allow edits while keeping every delete blocked.'
      : 'safe alternative: keep the operation inside the workspace, or move the target into a quarantine '
        + 'directory there and delete it after the user confirms. Deleting outside the workspace must be run '
        + 'by the user, or allowed through the shell-guard row\'s `additionalRoots` / `allowCommands`.')
  return lines.join('\n')
}
