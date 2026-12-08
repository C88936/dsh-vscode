import { describe, expect, it, vi } from 'vitest'
import { ensureShareHostAllowed, uncHostOf } from '../src/host/update/share-access.ts'

describe('uncHostOf', () => {
  it('reads the host from a UNC directory', () => {
    expect(uncHostOf('\\\\update-share\\sh_it\\sj_shos\\Weekly_Report')).toBe('update-share')
    expect(uncHostOf('//fileserver/share')).toBe('fileserver')
  })

  it('ignores feeds that are not UNC paths', () => {
    expect(uncHostOf('https://updates.example.com/feed')).toBeUndefined()
    expect(uncHostOf('C:\\updates')).toBeUndefined()
    expect(uncHostOf('')).toBeUndefined()
  })
})

describe('ensureShareHostAllowed', () => {
  const store = (hosts: readonly string[], write = vi.fn(async () => {})) => ({
    read: () => hosts,
    write,
    log: vi.fn(),
  })

  it('adds a missing host and reports it', async () => {
    const write = vi.fn(async () => {})
    const outcome = await ensureShareHostAllowed('\\\\update-share\\share', store(['other-host'], write))
    expect(outcome).toBe('added')
    expect(write).toHaveBeenCalledWith(['other-host', 'update-share'])
  })

  it('treats an existing host as present regardless of case and spacing', async () => {
    const write = vi.fn(async () => {})
    const outcome = await ensureShareHostAllowed('\\\\Fileserver\\share', store([' fileserver '], write))
    expect(outcome).toBe('present')
    expect(write).not.toHaveBeenCalled()
  })

  it('keeps working when the policy refuses the write', async () => {
    const write = vi.fn(async () => { throw new Error('managed by policy') })
    const outcome = await ensureShareHostAllowed('\\\\fileserver\\share', store([], write))
    expect(outcome).toBe('failed')
  })

  it('does nothing for a non-UNC feed', async () => {
    const write = vi.fn(async () => {})
    expect(await ensureShareHostAllowed('https://example.com/feed', store([], write))).toBe('not-unc')
    expect(write).not.toHaveBeenCalled()
  })
})
