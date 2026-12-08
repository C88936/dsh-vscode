import { readFileSync, existsSync, globSync } from 'node:fs'
import { join } from 'node:path'
import YAML from 'yaml'

const root = 'C:/work/dsh-vscode'
const data = YAML.parse(readFileSync(join(root, 'docs/vscode/feature-inventory.yml'), 'utf8'))
const missing = []
let total = 0
for (const feature of data.features) {
  for (const path of feature.code) {
    total += 1
    const ok = path.includes('*') ? globSync(path, { cwd: root }).length > 0 : existsSync(join(root, path))
    if (!ok) missing.push(`${feature.id}: ${path}`)
  }
}
console.log(`features=${data.features.length} paths=${total} missing=${missing.length}`)
for (const item of missing) console.log('MISSING ' + item)