import { describe, expect, it } from 'vitest'
import { findFileReferences } from '../src/client/markdown/file-references.ts'

describe('findFileReferences', () => {
  it('finds the user\'s Chinese citation with a line range', () => {
    const text = '位置：cfOUP.cls：940-960（sbcheckassignfoupcondition，单lotxxx路径）'
    expect(findFileReferences(text)).toEqual([
      expect.objectContaining({ path: 'cfOUP.cls', line: 940, endLine: 960, absolute: false }),
    ])
  })

  it('finds absolute Windows paths with one line', () => {
    const [ref] = findFileReferences('见 E:\\proj\\src\\a.ts:42。')
    expect(ref).toMatchObject({ path: 'E:\\proj\\src\\a.ts', line: 42, absolute: true })
    expect(ref.endLine).toBeUndefined()
  })

  it('finds UNC and POSIX absolute paths', () => {
    expect(findFileReferences('\\\\server\\share\\a.bas').map(r => r.absolute)).toEqual([true])
    expect(findFileReferences('/home/x/a.py:7').map(r => r.path)).toEqual(['/home/x/a.py'])
  })

  it('finds workspace-relative paths and trims trailing punctuation', () => {
    const refs = findFileReferences('修改 src/service/a.cs，然后看 a.cs,')
    expect(refs.map(r => r.path)).toEqual(['src/service/a.cs', 'a.cs'])
  })

  it('ignores URLs and names without a known extension', () => {
    expect(findFileReferences('https://example.com/a.ts')).toEqual([])
    expect(findFileReferences('看 a.b 这个文件')).toEqual([])
  })
})
