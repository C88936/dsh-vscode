#!/usr/bin/env node
/**
 * Divergence gate for the VS Code fork.
 *
 * Classifies every source path under `packages/**` against the upstream merge
 * base and the current upstream head, then requires each path this fork changes
 * to be registered in docs/vscode/divergence-ledger.yml with a category and an
 * exit plan. Unregistered changes fail; stale ledger rows warn.
 *
 * Tests, READMEs and locales are not classified: they follow the source change
 * that owns them. Budget mode additionally enforces the post-merge targets.
 *
 * Usage: node apps/vscode/scripts/check-divergence.mjs [--upstream <ref>] [--head <ref>] [--strict-budget]
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const LEDGER = join(REPO, 'docs', 'vscode', 'divergence-ledger.yml')

const args = process.argv.slice(2)
const flag = name => {
  const index = args.indexOf(name)
  return index === -1 ? undefined : args[index + 1]
}
const UPSTREAM = flag('--upstream') ?? 'upstream-snapshots'
const HEAD = flag('--head') ?? 'HEAD'
const COMMITTED = args.includes('--committed')
const STRICT_BUDGET = args.includes('--strict-budget')

/** Source files the gate classifies; tests and prose follow their owner. */
const SOURCE = /\.(ts|tsx|css)$/u
const NON_SOURCE = /(^|\/)tests?\/|README|\.i18n\.yaml$|\/locale\//u

const git = (...argv) => execFileSync('git', argv, { cwd: REPO, maxBuffer: 512 * 1024 * 1024 }).toString()
const gitEnv = (argv, env) => execFileSync('git', argv, { cwd: REPO, env: { ...process.env, ...env }, maxBuffer: 512 * 1024 * 1024 }).toString()

/**
 * Snapshot the working tree as a tree object so uncommitted cleanup is
 * classified instead of the stale commit. Ignored files stay out.
 * @returns the tree id of the current working tree.
 */
function snapshotWorktree() {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-divergence-'))
  const env = { GIT_INDEX_FILE: join(dir, 'index') }
  try {
    gitEnv(['read-tree', HEAD], env)
    gitEnv(['add', '-u'], env)
    gitEnv(['add', '-A'], env)
    return gitEnv(['write-tree'], env).trim()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** Map of path → blob id for one revision. */
function treeOf(rev) {
  const map = new Map()
  for (const line of git('ls-tree', '-r', rev).split('\n')) {
    if (line === '') continue
    const tab = line.indexOf('\t')
    map.set(line.slice(tab + 1), line.slice(0, tab).split(' ')[2])
  }
  return map
}

const base = git('merge-base', HEAD, UPSTREAM).trim()
const forkRef = COMMITTED ? HEAD : snapshotWorktree()
const trees = { base: treeOf(base), upstream: treeOf(UPSTREAM), fork: treeOf(forkRef) }
const paths = new Set([...trees.base.keys(), ...trees.upstream.keys(), ...trees.fork.keys()])

/** Bucket for one path; see docs/vscode/DIVERGENCE_POLICY.md. */
function classify(path) {
  const b = trees.base.get(path)
  const u = trees.upstream.get(path)
  const f = trees.fork.get(path)
  if (u === undefined && f === undefined) return 'bothGone'
  if (f === undefined) return b === undefined ? 'upstreamAdded' : 'forkDeleted'
  if (u === undefined) return b === undefined ? 'forkAdded' : f === b ? 'upstreamDeleted' : 'upstreamDeletedEdited'
  if (b === undefined) return f === u ? 'fastForwarded' : 'upstreamAddedAndForked'
  if (b === u) return f === b ? 'identical' : 'ourEdit'
  if (f === b) return 'behind'
  if (f === u) return 'fastForwarded'
  return 'conflict'
}

/** A path this fork changed, as opposed to one upstream changed or both kept. */
const OURS = new Set(['ourEdit', 'conflict', 'forkAdded', 'forkDeleted', 'upstreamDeletedEdited', 'upstreamAddedAndForked'])

/** Convert one ledger pattern to a matcher. */
function matcher(pattern) {
  if (pattern.endsWith('/**')) {
    const prefix = pattern.slice(0, -3)
    return path => path === prefix || path.startsWith(`${prefix}/`)
  }
  if (pattern.includes('*')) {
    const source = pattern.split('**').map(part => part.split('*')
      .map(text => text.replaceAll(/[.+?^${}()|[\]\\]/gu, '\\$&'))
      .join('[^/]*')).join('.*')
    const re = new RegExp(`^${source}$`, 'u')
    return path => re.test(path)
  }
  return path => path === pattern
}

const ledger = parse(readFileSync(LEDGER, 'utf8'))

const registered = []
for (const entry of ledger) {
  const match = entry.paths.map(matcher)
  registered.push({ entry, matches: path => match.some(test => test(path)) })
}

const buckets = {}
const ours = []
for (const path of paths) {
  const bucket = classify(path)
  buckets[bucket] = (buckets[bucket] ?? 0) + 1
  if (OURS.has(bucket) && SOURCE.test(path) && !NON_SOURCE.test(path) && path.startsWith('packages/')) ours.push({ path, bucket })
}

const unregistered = ours.filter(({ path }) => !registered.some(({ matches }) => matches(path)))
const used = new Set()
for (const { path } of ours) for (const row of registered) if (row.matches(path)) used.add(row.entry.id)
const stale = ledger.filter(entry => entry.category !== 'B' && !used.has(entry.id))

const order = ['identical', 'behind', 'upstreamAdded', 'upstreamDeleted', 'upstreamDeletedEdited', 'forkAdded', 'ourEdit', 'conflict', 'forkDeleted']
console.log(`base ${base.slice(0, 10)} → upstream ${UPSTREAM} → ${COMMITTED ? 'committed HEAD' : 'working tree'} ${forkRef.slice(0, 10)}`)
for (const bucket of order) if (buckets[bucket] !== undefined) console.log(`  ${bucket.padEnd(18)} ${String(buckets[bucket]).padStart(6)}`)
console.log(`  ${'ours (source)'.padEnd(18)} ${String(ours.length).padStart(6)}`)

if (stale.length > 0) {
  console.warn('\nstale ledger rows (no matching path): ' + stale.map(entry => entry.id).join(', '))
}

if (unregistered.length > 0) {
  console.error(`\n${unregistered.length} unregistered packages/** source change(s):`)
  for (const { path, bucket } of unregistered) console.error(`  [${bucket}] ${path}`)
  console.error('\nAdd a row to docs/vscode/divergence-ledger.yml with a category and an exit plan.')
  process.exit(1)
}

const conflicts = ours.filter(({ bucket }) => bucket === 'conflict').length
const sourceBudget = Number(process.env.DIVERGENCE_BUDGET_SOURCE ?? '50')
const conflictBudget = Number(process.env.DIVERGENCE_BUDGET_CONFLICT ?? '30')

if (STRICT_BUDGET && (ours.length > sourceBudget || conflicts > conflictBudget)) {
  console.error(`\nover budget: ${ours.length} source change(s) (limit ${sourceBudget}), ${conflicts} conflict(s) (limit ${conflictBudget})`)
  process.exit(2)
}

console.log(`\nok: ${ours.length} registered source change(s), ${conflicts} conflict(s)${STRICT_BUDGET ? '' : ' (budget not enforced)'}`)
