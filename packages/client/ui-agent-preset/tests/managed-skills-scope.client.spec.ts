import { describe, expect, it } from 'vitest'
import { sameSkillPath, skillPathTitle } from '../src/client/managed-skills-scope.ts'

describe('sameSkillPath', () => {
  it('folds separators and case when the host is case-insensitive', () => {
    expect(sameSkillPath('C:\\Work\\Demo', 'c:/work/demo', false)).toBe(true)
    expect(sameSkillPath('C:\\Work\\Demo\\', 'c:/work/demo', false)).toBe(true)
  })

  it('keeps case-sensitive hosts exact', () => {
    expect(sameSkillPath('/work/demo', '/work/demo/', true)).toBe(true)
    expect(sameSkillPath('/work/Demo', '/work/demo', true)).toBe(false)
    expect(sameSkillPath('/work\\demo', '/work/demo', true)).toBe(false)
  })
})

describe('skillPathTitle', () => {
  it('uses the final segment and keeps a root path', () => {
    expect(skillPathTitle('E:\\transer\\pcl\\新建文件夹')).toBe('新建文件夹')
    expect(skillPathTitle('E:\\')).toBe('E:')
  })
})
