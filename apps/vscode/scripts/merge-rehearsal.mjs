#!/usr/bin/env node
/**
 * Offline merge rehearsal for the next upstream release.
 *
 * Three-way-composes the merge base, this HEAD and the upstream ref into a
 * throwaway index, then reports the unmerged paths without checking anything
 * out or touching the working tree. It needs no network: the upstream ref's
 * trees and the local blobs are enough for classification.
 *
 * Stage groups: `123` both sides changed, `12` ours changed and upstream
 * deleted, `13` ours deleted and upstream changed, `23` both added.
 *
 * Usage: node apps/vscode/scripts/merge-rehearsal.mjs [--upstream <ref>] [--head <ref>] [--out <file>]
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
const HEAD = flag('--head') ?? 'HEAD'
const COMMITTED = args.includes('--committed')
const OUT = resolve(REPO, flag('--out') ?? '.artifacts/merge-conflicts.txt')

const git = (argv, env) => execFileSync('git', argv, { cwd: REPO, env: { ...process.env, ...env }, maxBuffer: 512 * 1024 * 1024 }).toString()

const base = git(['merge-base', HEAD, UPSTREAM]).trim()
const treeOf = rev => git(['rev-parse', `${rev}^{tree}`]).trim()

/** Snapshot the working tree so uncommitted cleanup is part of the rehearsal. */
function snapshotWorktree() {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-snapshot-'))
  const env = { GIT_INDEX_FILE: join(dir, 'index') }
  try {
    git(['read-tree', HEAD], env)
    git(['add', '-u'], env)
    git(['add', '-A'], env)
    return git(['write-tree'], env).trim()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const headTree = COMMITTED ? treeOf(HEAD) : snapshotWorktree()

const dir = mkdtempSync(join(tmpdir(), 'dsh-merge-'))
const index = join(dir, 'index')
const env = { GIT_INDEX_FILE: index }
try {
  git(['read-tree', '-m', '--aggressive', treeOf(base), headTree, treeOf(UPSTREAM)], env)
  const unmerged = git(['ls-files', '-u'], env).split('\n').filter(line => line !== '')
  const byPath = new Map()
  for (const line of unmerged) {
    const tab = line.indexOf('\t')
    const stage = line.slice(0, tab).split(/\s+/u)[2]
    const path = line.slice(tab + 1)
    if (!byPath.has(path)) byPath.set(path, new Set())
    byPath.get(path).add(stage)
  }
  const rows = [...byPath].map(([path, stages]) => ({ path, stages: [...stages].sort().join('') }))
  const groups = {}
  for (const row of rows) groups[row.stages] = (groups[row.stages] ?? 0) + 1

  const source = rows.filter(row => /\.(ts|tsx|css)$/u.test(row.path) && !/(^|\/)tests?\//u.test(row.path) && row.path.startsWith('packages/'))

  console.log(`base ${base.slice(0, 10)} | head ${HEAD} | upstream ${UPSTREAM}`)
  console.log(`unmerged paths: ${rows.length}`)
  for (const [stages, count] of Object.entries(groups).sort((a, b) => b[1] - a[1])) {
    const label = { 123: 'both changed', 12: 'ours changed / upstream deleted', 13: 'ours deleted / upstream changed', 23: 'both added' }[stages] ?? stages
    console.log(`  ${stages.padEnd(4)} ${String(count).padStart(4)}  ${label}`)
  }
  console.log(`  source conflicts: ${source.length}`)

  const lines = rows.sort((a, b) => a.path.localeCompare(b.path)).map(row => `${row.stages}\t${row.path}`)
  writeFileSync(OUT, `${lines.join('\n')}\n`)
  console.log(`written: ${OUT}`)
} finally {
  rmSync(dir, { recursive: true, force: true })
}
