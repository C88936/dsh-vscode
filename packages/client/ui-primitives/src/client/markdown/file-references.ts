/**
 * Find file references in assistant prose so the carrier can make them clickable.
 *
 * Assistant answers cite locations as absolute paths, workspace-relative paths,
 * or bare file names, often with a line or line range and Chinese punctuation
 * (`cfOUP.cls：940-960（...）`). This module only locates the span and parses the
 * line numbers; resolving a bare name to a real file belongs to the carrier,
 * which can search the workspace.
 * @module @deepseek-ai/dsh-client-ui-primitives/markdown/file-references
 */

/** One file reference found in prose. */
export interface FileReference {
  /** Offset of the first character of the reference in the source text. */
  readonly start: number
  /** Offset one past the last character of the reference. */
  readonly end: number
  /** The referenced path, without trailing punctuation or line numbers. */
  readonly path: string
  /** First cited line, when the text carries one. */
  readonly line?: number
  /** Last cited line of a range, when the text carries one. */
  readonly endLine?: number
  /** Whether the path is absolute (`C:\`, `\\host\`, or `/`). */
  readonly absolute: boolean
}

/** Known source/document extensions; a bare name must carry one to count. */
const EXTENSIONS = [
  'cls', 'bas', 'frm', 'ctl', 'pag', 'vbp', 'vb', 'vbs', 'cs', 'csproj', 'sln', 'sql',
  'ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'json', 'yml', 'yaml', 'toml', 'ini', 'cfg',
  'md', 'txt', 'csv', 'xml', 'html', 'css', 'scss', 'py', 'ps1', 'cmd', 'bat', 'sh',
  'java', 'kt', 'c', 'h', 'cpp', 'hpp', 'rs', 'go', 'rb', 'php', 'pptx', 'docx', 'xlsx', 'pdf',
] as const

/** A path segment: no whitespace, no punctuation that ends a citation. */
const SEGMENT = String.raw`[^\s，。；：、（）()\[\]{}"'<>|*?]+`

/**
 * One path candidate followed by an optional `:line` or `:line-line` with ASCII
 * or full-width punctuation, plus an optional range separator of `-`, `–` or `~`.
 */
const REFERENCE = new RegExp(
  String.raw`(?:[A-Za-z]:[\\/]|\\\\|/)?(?:${SEGMENT}[\\/])*[^\s，。；：、（）()\[\]{}"'<>|*?]+\.(?:${EXTENSIONS.join('|')})(?:[:：](\d+)(?:\s*[-–~]\s*(\d+))?)?`,
  'giu',
)

/** Characters that may trail a citation and must not become part of the path. */
const TRAILING = new Set(['.', ',', ';', ':', '：', '、', '，', '。', ')', '）', ']', '】', '}', '》', '>', '"', "'"])

/**
 * Find every file reference in one piece of prose.
 *
 * The scan is deliberately conservative: a bare name needs a known extension, a
 * line suffix may use ASCII or full-width punctuation, and trailing punctuation
 * is trimmed. Absolute paths are flagged so the carrier can open them without a
 * workspace search.
 * @param text - prose to scan.
 * @returns references in source order.
 */
export function findFileReferences(text: string): FileReference[] {
  const found: FileReference[] = []
  REFERENCE.lastIndex = 0
  for (let match = REFERENCE.exec(text); match !== null; match = REFERENCE.exec(text)) {
    let path = match[0]
    const lineText = match[1]
    const endLineText = match[2]
    // The line suffix is captured separately; strip it from the displayed path.
    if (lineText !== undefined) {
      const suffix = /[:：]\d+(?:\s*[-–~]\s*\d+)?$/u.exec(path)
      if (suffix !== null) path = path.slice(0, path.length - suffix[0].length)
    }
    while (path.length > 0 && TRAILING.has(path[path.length - 1] ?? '')) path = path.slice(0, -1)
    if (path.length === 0) continue
    // A URL or a drive letter alone is not a file reference.
    if (/^[a-z]+:\/\//iu.test(path)) continue
    const start = match.index
    found.push({
      start,
      end: start + match[0].length,
      path,
      ...lineText === undefined ? {} : { line: Number(lineText) },
      ...endLineText === undefined ? {} : { endLine: Number(endLineText) },
      absolute: /^(?:[A-Za-z]:[\\/]|\\\\|\/)/u.test(path),
    })
  }
  return found
}
