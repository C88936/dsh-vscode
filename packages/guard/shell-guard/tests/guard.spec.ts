/**
 * Deterministic shell policy: which command shapes are refused, under which
 * root, and how a network share or a Session directory changes the answer.
 */
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { evaluate, normalizeConfig, type NormalizedShellGuard } from '../src/guard.ts'

const root = process.cwd()
const config = normalizeConfig({ workspaceRoot: root })
/** A directory that is provably outside the workspace on every platform. */
const outside = resolve(root, '..', 'outside-workspace-target')
/** A Session directory used to prove the Session overrides the configured root. */
const sessionRoot = resolve(root, '..', 'project-under-test')

/**
 * Judge one PowerShell call.
 * @param command - command text.
 * @param cfg - policy to judge against.
 * @param workdir - call working directory.
 * @returns the rule id that denied it, or undefined when allowed.
 */
function ruleOf(
  command: string,
  cfg: NormalizedShellGuard = config,
  workdir?: string,
): string | undefined {
  const result = evaluate(
    { name: 'pwsh', arguments: { command, ...workdir === undefined ? {} : { workdir } } },
    cfg,
  )
  return result === undefined ? undefined : /rule ([a-z-]+)/u.exec(result)?.[1]
}

describe('shell guard rules', () => {
  it.each<[string, string, string | undefined]>([
    ['allows an ordinary command', 'pnpm test', undefined],
    ['allows a delete inside the workspace', `Remove-Item -Recurse "${join(root, '.tmp', 'old')}"`, undefined],
    ['allows a delete whose target is the workspace name', `Remove-Item "${join(root, '.purge-2026')}" -Recurse -Force`, undefined],
    ['denies diskpart', 'diskpart', 'disk-operation'],
    ['denies mkfs', 'mkfs.ext4 /dev/sdb1', 'disk-operation'],
    ['denies a recursive delete outside the workspace', `Remove-Item -Recurse "${outside}"`, 'outside-workspace'],
    ['denies del /s outside the workspace', `del /s /q "${join(outside, 'temp')}"`, 'outside-workspace'],
    ['denies an unresolved environment target', 'rd /s /q %TEMP%\\dsh-OzajuK', 'unresolved-target'],
    ['denies an unresolved shell variable', 'rm -rf $env:TEMP/dsh-spill', 'unresolved-target'],
    ['denies a delete of the root', 'rm -rf /', 'broad-target'],
    ['denies a delete of the parent', 'rm -rf ..', 'broad-target'],
    ['denies a targetless git clean', 'git clean -xdf', 'unresolved-target'],
  ])('%s', (_label, command, expected) => {
    expect(ruleOf(command)).toBe(expected)
  })

  it.each([
    String.raw`git rm -r S:\qa\file.txt`,
    String.raw`npm exec -- rm -rf P:\qa\folder`,
  ])('blocks a protected drive target in an allowlisted command (%s)', (command) => {
    const policy = normalizeConfig({ workspaceRoot: root, allowCommands: ['git', 'npm'], protectedDriveLetters: ['S', 'P'] })
    expect(ruleOf(command, policy)).toBe('network-path')
  })

  it('denies a bulk delete that runs outside the workspace', () => {
    expect(ruleOf('Remove-Item -Recurse scratch', config, outside)).toBe('workdir-outside-workspace')
  })

  it('denies a network target, a network workdir, and the long-path UNC form', () => {
    expect(ruleOf('Remove-Item -Recurse -Force \\\\fileserver\\share\\data')).toBe('network-path')
    expect(ruleOf('rm -rf //nas/data')).toBe('network-path')
    expect(ruleOf('Remove-Item -Recurse data', config, '\\\\fileserver\\share')).toBe('network-path')
    expect(ruleOf('Remove-Item -Recurse \\\\?\\UNC\\fileserver\\share\\data')).toBe('network-path')
  })

  it('allows reading and writing on a share under the default no-delete mode', () => {
    expect(ruleOf('Get-ChildItem -LiteralPath \\\\fileserver\\share\\data')).toBeUndefined()
    expect(ruleOf('Get-Content \\\\fileserver\\share\\data\\report.csv')).toBeUndefined()
    expect(ruleOf('Set-Content -Path \\\\fileserver\\share\\a.txt -Value x')).toBeUndefined()
    expect(ruleOf('Remove-Item \\\\fileserver\\share\\file.txt')).toBe('network-path')
  })

  it('refuses writes on a share under read-only mode', () => {
    const readOnly = normalizeConfig({ workspaceRoot: root, networkPathMode: 'read-only' })
    expect(ruleOf('Set-Content -Path \\\\fileserver\\share\\a.txt -Value x', readOnly)).toBe('network-write')
    expect(ruleOf('Remove-Item \\\\fileserver\\share\\file.txt', readOnly)).toBe('network-path')
    expect(ruleOf('Get-Content \\\\fileserver\\share\\a.txt', readOnly)).toBeUndefined()
  })

  it('treats a configured drive letter as a network share', () => {
    const mapped = normalizeConfig({ workspaceRoot: root, protectedDriveLetters: ['Z'] })
    expect(ruleOf('Remove-Item -Recurse Z:\\data', mapped)).toBe('network-path')
  })

  it('lets the Session directory replace the configured root', () => {
    const insideSession = `Remove-Item -Recurse "${join(sessionRoot, 'build')}"`
    expect(evaluate({ name: 'pwsh', arguments: { command: insideSession } }, config, sessionRoot)).toBeUndefined()
    expect(evaluate({ name: 'pwsh', arguments: { command: `Remove-Item -Recurse "${outside}"` } }, config, sessionRoot))
      .toMatch(/rule outside-workspace/u)
  })

  it('lets an allowlisted prefix skip the local bulk-delete rule', () => {
    const allowlisted = normalizeConfig({ workspaceRoot: root, allowCommands: ['Remove-Item'] })
    expect(ruleOf(`Remove-Item -Recurse "${outside}"`, allowlisted)).toBeUndefined()
  })

  it.each(['\\\\fileserver\\share\\data', 'S:\\data', 'P:\\data'])('denies allowlisted deletes on %s', (target) => {
    const allowlisted = normalizeConfig({ workspaceRoot: root, protectedDriveLetters: ['S', 'P'], allowCommands: ['Remove-Item'] })
    expect(ruleOf(`Remove-Item -LiteralPath '${target}'`, allowlisted)).toBe('network-path')
    expect(ruleOf(`Remove-Item -LiteralPath '${target}' -Recurse`, allowlisted)).toBe('network-path')
  })

  it.skipIf(process.platform !== 'win32')('denies an allowlisted relative delete from a share working directory', () => {
    const allowlisted = normalizeConfig({ workspaceRoot: root, protectedDriveLetters: ['S'], allowCommands: ['Remove-Item'] })
    expect(ruleOf('Remove-Item -LiteralPath old.txt', allowlisted, 'S:/')).toBe('network-path')
  })

  it('keeps the explicit write exception in read-only mode', () => {
    const allowlisted = normalizeConfig({ workspaceRoot: root, networkPathMode: 'read-only', allowCommands: ['Set-Content'] })
    expect(ruleOf('Set-Content -Path \\\\fileserver\\share\\a.txt -Value x', allowlisted)).toBeUndefined()
  })

  it('ignores tools outside the configured shell tool set and a disabled row', () => {
    expect(evaluate({ name: 'read', arguments: { command: 'rm -rf /' } }, config)).toBeUndefined()
    expect(evaluate({ name: 'pwsh', arguments: { command: 'rm -rf /' } }, normalizeConfig({ workspaceRoot: root, enabled: false })))
      .toBeUndefined()
  })

  it('reads a bash script argument as the command text', () => {
    const result = evaluate({ name: 'bash', arguments: { script: 'rm -rf /' } }, config)
    expect(result).toMatch(/rule broad-target/u)
  })

  it('rejects unusable configuration at load', () => {
    expect(() => normalizeConfig({ workspaceRoot: 'relative/path' })).toThrow(/must be absolute/u)
    // @ts-expect-error - a scalar is rejected at load, which is what this asserts.
    expect(() => normalizeConfig({ workspaceRoot: root, allowCommands: 'rm' })).toThrow(/must be an array/u)
    expect(() => normalizeConfig({ workspaceRoot: root, protectedDriveLetters: ['ZZ'] })).toThrow(/drive letter/u)
    expect(() => normalizeConfig({ workspaceRoot: root, shellTools: [] })).toThrow(/must not be empty/u)
  })
})
