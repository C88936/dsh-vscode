/**
 * Produce the publishable tree for the public MIT repository.
 *
 * The working tree carries internal review records, deployment defaults and
 * local paths that must not leave the intranet. This script copies the tracked
 * files of one commit into a directory, removes the internal-only records,
 * rewrites deployment-specific defaults, and fails when a known internal token
 * survives.
 *
 * Usage: node apps/vscode/scripts/prepare-public.mjs --output <dir> [--ref <treeish>]
 */
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(here, '..', '..', '..')
const { values } = parseArgs({
  options: { output: { type: 'string' }, ref: { type: 'string' } },
  allowPositionals: false,
})
if (values.output === undefined) throw new Error('dsh: --output is required')
const output = resolve(values.output)
const ref = values.ref ?? 'HEAD'

/** Directories and files that exist only for the intranet product work. */
const INTERNAL_PATHS = [
  'docs/vscode/READINESS_HANDOFF.md',
  'docs/vscode/INTRANET_PLUGIN_ECOSYSTEM_REVIEW.md',
  'docs/vscode/INTRANET_PLUGIN_REVIEW_LEDGER.md',
  'docs/vscode/INTRANET_UPDATE.md',
  'docs/vscode/UPSTREAM_INTERNAL_RELEASE_DISCUSSION.md',
  'docs/vscode/RUNTIME_COMPOSITION_REVIEW.md',
  'docs/vscode/VSCODE_61_SCENARIO_REVIEW.md',
  'docs/vscode/C1_C20_ACCEPTANCE.md',
  'docs/vscode/C1_C20_IMPLEMENTATION_REPORT.md',
  'docs/vscode/C1_C25_ACCEPTANCE.md',
  'docs/vscode/C1_C25_PRODUCT_ACCEPTANCE.md',
  'docs/vscode/C1_C25_PRODUCT_ROUND_A2_A3.md',
  'docs/vscode/C1_C25_REMAINING_DESIGN.md',
  'docs/vscode/C21_C25_DEVELOPMENT_HANDOFF.md',
  'docs/vscode/C9_C10_DEVELOPMENT.md',
  'docs/vscode/C9_C10_IMPLEMENTATION_PLAN.md',
  'docs/vscode/QA_0_1_0.md',
  'docs/vscode/QA_FUNCTIONAL_2026_11_19.md',
  'docs/vscode/TASK1_ACCEPTANCE.md',
  'docs/vscode/UPSTREAM_BACKPORTS_2026_11_19.md',
  'docs/vscode/IMPLEMENTATION_HANDOFF_2026_11_19.md',
  'docs/vscode/UPGRADE_0_2_3_IMPACT.md',
  // Upstream CI workflows reference internal release infrastructure and need a
  // token scope this repository's automation does not request.
  '.github/workflows',
  'apps/vscode/notes',
  // This scrubber names the internal tokens it removes; it stays private.
  'apps/vscode/scripts/prepare-public.mjs',
  // Share publishing is an intranet operation and its examples name the share.
  'apps/vscode/scripts/publish-share.ps1',
  'apps/vscode/session.md',
]

/** Text substitutions applied to every surviving text file. */
const REDACTIONS = [
  [/\\{2,}10\.101\.56\.12\\[^"'\s]*/gu, ''],
  [/https?:\/\/gateway\.example\.com(?::\d+)?\/v1/gu, 'http://127.0.0.1:8080/v1'],
  [/Qwen3\.6-35B-A3B-thinking/gu, 'your-model-id'],
  [/your-extra-model-id/gu, 'your-extra-model-id'],
  [/\\{2,}10\.101\.56\.12/gu, ''],
]

/** Files the scrub never rewrites, because they are binary or generated. */
const TEXT_EXTENSIONS = new Set(['.md', '.json', '.yml', '.yaml', '.ts', '.tsx', '.js', '.mjs', '.cjs', '.txt', '.less', '.css', '.svg', '.html', '.py', '.ps1', '.sh'])

/**
 * Copy the tracked files of one commit into `output`.
 * @param commit - tree or commit to export.
 * @param target - empty destination directory.
 */
function exportTree(commit, target) {
  rmSync(target, { recursive: true, force: true })
  mkdirSync(target, { recursive: true })
  const listing = execFileSync('git', ['ls-tree', '-r', '--name-only', '-z', commit], { cwd: repoRoot, encoding: 'utf8', maxBuffer: 128 * 1024 * 1024 })
    .split('\0')
    .filter(name => name !== '')
  for (const name of listing) {
    const source = join(repoRoot, name)
    if (!existsSync(source)) continue
    const destination = join(target, name)
    mkdirSync(dirname(destination), { recursive: true })
    cpSync(source, destination)
  }
  return listing
}

/**
 * Remove internal paths and apply the redactions.
 * @param target - exported tree.
 * @param listing - exported file names.
 * @returns the surviving relative paths.
 */
function scrub(target, listing) {
  const kept = []
  for (const name of listing) {
    if (INTERNAL_PATHS.some(internal => name === internal || name.startsWith(`${internal}/`))) continue
    kept.push(name)
  }
  for (const name of INTERNAL_PATHS) rmSync(join(target, name), { recursive: true, force: true })
  for (const name of kept) {
    const path = join(target, name)
    if (!TEXT_EXTENSIONS.has(name.slice(name.lastIndexOf('.')))) continue
    if (statSync(path).size > 4 * 1024 * 1024) continue
    let text = readFileSync(path, 'utf8')
    let changed = false
    for (const [pattern, replacement] of REDACTIONS) {
      const next = text.replace(pattern, replacement)
      if (next !== text) changed = true
      text = next
    }
    if (changed) writeFileSync(path, text)
  }
  return kept
}

/**
 * Fail when a known internal token survives the scrub.
 * @param target - scrubbed tree.
 * @param kept - surviving relative paths.
 */
function assertClean(target, kept) {
  const tokens = ['example', 'update-share', 'Qwen3.6-35B-A3B', 'your-extra-model-id']
  const hits = []
  for (const name of kept) {
    // This file names every token it removes, so it cannot pass its own check.
    if (name === 'apps/vscode/scripts/prepare-public.mjs') continue
    if (!TEXT_EXTENSIONS.has(name.slice(name.lastIndexOf('.')))) continue
    const path = join(target, name)
    if (statSync(path).size > 4 * 1024 * 1024) continue
    const text = readFileSync(path, 'utf8')
    for (const token of tokens) if (text.includes(token)) hits.push(`${name}: ${token}`)
  }
  if (hits.length > 0) throw new Error(`dsh: public tree still carries internal tokens:\n- ${hits.join('\n- ')}`)
}


/**
 * Fork-specific README that replaces the upstream one in the public tree.
 */
const PUBLIC_README = `# DSH for VS Code (fork)

This repository is a fork of [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) that adds a VS Code extension under \`apps/vscode\`: the DSH application boots beside the extension host and renders its own client shell in a webview.

- Upstream: deepseek-ai/deepseek-harness, tag \`dsh-v0.2.3-alpha.3\`
- Extension: \`apps/vscode\` (TypeScript, VS Code 1.96 or newer)
- Licence: MIT (see \`LICENSE\`); third-party notices stay in \`THIRD_PARTY_NOTICES.md\`

## Build

Prerequisites: Windows 10/11 x64, Node.js 24.22.3 or newer, pnpm 11.x.

\`\`\`sh
node apps/vscode/scripts/bootstrap-vscode.mjs
\`\`\`

That runs dependencies, artifacts, the extension bundle, the Office payload, the managed runtime and the VSIX packaging in order, then prints the artifact path and SHA-256. [\`docs/vscode/SELF_DEPLOY.md\`](docs/vscode/SELF_DEPLOY.md) documents every step, the offline equivalents, and troubleshooting.

What this fork adds, what an intranet deployment needs, what to configure, what can fail and what is not verified yet: [\`docs/vscode/WHAT_WE_DID.md\`](docs/vscode/WHAT_WE_DID.md) (written in Chinese).

Deployment defaults, intranet review records and packaged runtimes are not part of this repository.
`
const listing = exportTree(ref, output)
const kept = scrub(output, listing)
writeFileSync(join(output, 'README.md'), PUBLIC_README)
assertClean(output, kept)
const bytes = kept.reduce((total, name) => total + statSync(join(output, name)).size, 0)
process.stdout.write(`public tree: ${String(kept.length)} files, ${String(Math.round(bytes / 1024 / 1024))} MB -> ${relative(repoRoot, output)}\n`)
