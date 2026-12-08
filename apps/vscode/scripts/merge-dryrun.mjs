#!/usr/bin/env node
/**
 * Real merge dry run in a throwaway worktree.
 *
 * Unlike the read-tree rehearsal, this performs an actual `git merge`, so
 * rename detection applies and a path upstream moved is paired with its new
 * location instead of showing up as delete/modify. Nothing touches the main
 * working tree: the merge happens in a detached worktree created from a
 * snapshot commit and is aborted afterwards.
 *
 * Usage: node apps/vscode/scripts/merge-dryrun.mjs [--upstream <ref>] [--out <file>]
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const args = process.argv.slice(2)
const flag = name => {
  const index = args.indexOf(name)
  return index === -1 ? undefined : args[index + 1]
}
const UPSTREAM = flag('--upstream') ?? 'upstream-snapshots'
const OUT = resolve(REPO, flag('--out') ?? '.artifacts/merge-conflicts-real.txt')

const env = {
  ...process.env,
  GIT_AUTHOR_NAME: process.env.GIT_AUTHOR_NAME ?? 'dsh-merge-dryrun',
  GIT_AUTHOR_EMAIL: process.env.GIT_AUTHOR_EMAIL ?? 'dsh-merge-dryrun@local',
  GIT_COMMITTER_NAME: process.env.GIT_COMMITTER_NAME ?? 'dsh-merge-dryrun',
  GIT_COMMITTER_EMAIL: process.env.GIT_COMMITTER_EMAIL ?? 'dsh-merge-dryrun@local',
}
const git = (argv, extraEnv = {}) => execFileSync('git', argv, {
  cwd: REPO, env: { ...env, ...extraEnv }, maxBuffer: 512 * 1024 * 1024, stdio: 'pipe',
}).toString()

const base = git(['merge-base', 'HEAD', UPSTREAM]).trim()
const upstreamTree = git(['rev-parse', `${UPSTREAM}^{tree}`]).trim()
const upstreamCommit = git(['commit-tree', upstreamTree, '-p', base, '-m', `merge dry run: ${UPSTREAM}`]).trim()

/** Snapshot the working tree so uncommitted work is part of the dry run. */
function snapshotCommit() {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-dryrun-snap-'))
  const indexEnv = { GIT_INDEX_FILE: join(dir, 'index') }
  try {
    git(['read-tree', 'HEAD'], indexEnv)
    git(['add', '-u'], indexEnv)
    git(['add', '-A'], indexEnv)
    const tree = git(['write-tree'], indexEnv).trim()
    return git(['commit-tree', tree, '-p', 'HEAD', '-m', 'merge dry run: working tree']).trim()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const snapshot = snapshotCommit()
const worktree = mkdtempSync(join(tmpdir(), 'dsh-merge-worktree-'))
let conflicts = []
try {
  git(['worktree', 'add', '--detach', worktree, snapshot])
  const inWorktree = argv => execFileSync('git', argv, {
    cwd: worktree, env, maxBuffer: 512 * 1024 * 1024, stdio: 'pipe',
  }).toString()

  let merged = true
  try {
    inWorktree(['merge', '--no-commit', '--no-ff', upstreamCommit])
  } catch {
    merged = false
  }

  const status = inWorktree(['status', '--porcelain'])
  for (const line of status.split('\n')) {
    if (line === '') continue
    const code = line.slice(0, 2)
    if (!/^(DD|AU|UD|UA|DU|AA|UU)$/u.test(code)) continue
    conflicts.push({ code, path: line.slice(3) })
  }
  inWorktree(['merge', '--abort'])
  writeFileSync(OUT, conflicts.map(({ code, path }) => `${code}\t${path}`).sort().join('\n') + '\n')

  const counts = {}
  for (const { code } of conflicts) counts[code] = (counts[code] ?? 0) + 1
  console.log(`base ${base.slice(0, 10)} | merge ${UPSTREAM} into working tree`)
  console.log(`merge completed without conflicts: ${merged}`)
  console.log(`conflicting paths: ${conflicts.length}`)
  for (const [code, count] of Object.entries(counts).sort((a, b) => b[1] - a[1])) console.log(`  ${code} ${count}`)
  console.log(`written: ${OUT}`)
} finally {
  try { git(['worktree', 'remove', '--force', worktree]) } catch { rmSync(worktree, { recursive: true, force: true }) }
}
