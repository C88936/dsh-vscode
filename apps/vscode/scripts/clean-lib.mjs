/**
 * Remove the previous build's artifacts before tsdown writes new ones.
 *
 * tsdown emits content-hashed chunks beside the entries and does not delete an
 * earlier generation, so every rebuild would leave its stale chunks in `lib`;
 * packaging copies the whole directory.
 * @module dsh-vscode/scripts/clean-lib
 */
import { rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
rmSync(join(root, 'lib'), { recursive: true, force: true })
