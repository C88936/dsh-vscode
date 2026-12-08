#!/usr/bin/env node
/**
 * Turn the merge rehearsal into an actionable plan.
 *
 * Reads `.artifacts/merge-conflicts.txt` (written by merge-rehearsal.mjs), pairs
 * every unmerged path with its ledger category, and prints the resolution rule
 * for that category. Unregistered paths are reported as such.
 *
 * Usage: node apps/vscode/scripts/merge-plan.mjs [--conflicts <file>] [--out <file>]
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const args = process.argv.slice(2)
const flag = name => {
  const index = args.indexOf(name)
  return index === -1 ? undefined : args[index + 1]
}
const CONFLICTS = resolve(REPO, flag('--conflicts') ?? '.artifacts/merge-conflicts.txt')
const OUT = resolve(REPO, flag('--out') ?? 'docs/vscode/MERGE_PLAN.md')

const ledger = parse(readFileSync(join(REPO, 'docs', 'vscode', 'divergence-ledger.yml'), 'utf8'))

function matcher(pattern) {
  if (pattern.endsWith('/**')) {
    const prefix = pattern.slice(0, -3)
    return path => path === prefix || path.startsWith(`${prefix}/`)
  }
  if (pattern.includes('*')) {
    const source = pattern.split('**').map(part => part.split('*')
      .map(text => text.replaceAll(/[.+?^${}()|[\]\\]/gu, '\\$&'))
      .join('[^/]*')).join('.*')
    return path => new RegExp(`^${source}$`, 'u').test(path)
  }
  return path => path === pattern
}

const rules = {
  L: '保留我方：这是内网/部署能力，冲突后重新应用，配置项回到 overlay',
  V: '接受上游：先取上游文件，再按钩子/门控重放载体改动',
  G: '裁决：上游已实现就删我方版本，否则保留并挂上游 PR',
  R: '清理：恢复/复制的代码应删除或迁移到 apps/vscode',
  A: '回退：过程残留直接取上游',
  B: '重新生成：配置与清单取并集或重新生成',
}
const stageRules = {
  12: '我方改、上游删：把改动移植到上游新路径，旧路径删除',
  13: '我方删、上游改：决定保持删除还是接受上游（删除要写下理由）',
  23: '双方新增：按语义合并',
}

/** Merge status codes from a real merge, mapped to the read-tree stage groups. */
const STAGE_OF = { UU: '123', AA: '23', DU: '13', UD: '12' }

const rows = readFileSync(CONFLICTS, 'utf8').split('\n').filter(line => line !== '').map(line => {
  const tab = line.indexOf('\t')
  const code = line.slice(0, tab)
  return { code, stages: STAGE_OF[code] ?? code, path: line.slice(tab + 1) }
})

const TEST_OR_DOC = /(^|\/)tests?\/|README|\.md$|\.i18n\.yaml$|\/locale\/|snapshots\//u
const CONFIG = /(^|\/)(tsconfig[^/]*\.json|pnpm-workspace\.yaml|pnpm-lock\.yaml|\.gitignore|AGENTS\.md|cordis\.patch\.yml)$|package\.json$|^scripts\//u

const annotated = rows.map(row => {
  const entry = ledger.find(candidate => candidate.paths.some(pattern => matcher(pattern)(row.path)))
  if (entry !== undefined) {
    return {
      ...row,
      id: entry.id,
      category: entry.category,
      action: row.stages === '123' || row.stages === '23'
        ? rules[entry.category] ?? '未登记'
        : stageRules[row.stages] ?? '未分类',
    }
  }
  if (TEST_OR_DOC.test(row.path)) {
    return { ...row, id: '—', category: 'T', action: '测试/文档：跟随其所属源码改动一起处理' }
  }
  if (CONFIG.test(row.path)) {
    return { ...row, id: '—', category: 'B', action: rules.B }
  }
  return { ...row, id: '—', category: '?', action: '未登记：先在台账补一条，再决定' }
})

const groups = new Map()
for (const row of annotated) {
  const key = `${row.category}｜${row.action}`
  if (!groups.has(key)) groups.set(key, [])
  groups.get(key).push(row)
}

const lines = [
  '# alpha.3 合并执行计划',
  '',
  `由 \`rehearse:merge\` + 台账生成：${annotated.length} 个未合并路径。每个路径按其台账类别给出处置规则；未登记项排在最前。`,
  '',
  '## 汇总',
  '',
  '| 类别 | 数量 | 动作 |',
  '|---|---|---|',
]
for (const [key, list] of [...groups].sort((a, b) => b[1].length - a[1].length)) {
  const [category, action] = key.split('｜')
  lines.push(`| ${category} | ${list.length} | ${action} |`)
}
lines.push('', '## 明细', '')
for (const [key, list] of [...groups].sort((a, b) => b[1].length - a[1].length)) {
  const [category, action] = key.split('｜')
  lines.push(`### ${category} — ${action}（${list.length}）`, '')
  for (const row of list.sort((a, b) => a.path.localeCompare(b.path))) {
    lines.push(`- \`${row.path}\`（${row.stages}，${row.id}）`)
  }
  lines.push('')
}

writeFileSync(OUT, `${lines.join('\n').replace(/\n+$/u, '')}\n`)
for (const [key, list] of [...groups].sort((a, b) => b[1].length - a[1].length)) {
  console.log(`${key.padEnd(60)} ${String(list.length).padStart(3)}`)
}
console.log(`written: ${OUT}`)
