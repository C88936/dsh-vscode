// @vitest-environment jsdom
/** Fixed-menu placement used by the VS Code Webview, where anchor positioning is unavailable. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { observeMeasuredMenu } from '../src/client/measure-menu-position.ts'

/**
 * Build one measured box.
 * @param x - viewport left edge.
 * @param y - viewport top edge.
 * @param width - box width.
 * @param height - box height.
 * @returns the box as the layout reports it.
 */
function box(x: number, y: number, width: number, height: number): DOMRect {
  return DOMRect.fromRect({ x, y, width, height })
}

/**
 * Give the observer a controllable clock and viewport.
 * @returns the queued animation frames.
 */
function frames(): FrameRequestCallback[] {
  const queued: FrameRequestCallback[] = []
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    queued.push(callback)
    return queued.length
  })
  vi.stubGlobal('cancelAnimationFrame', () => {})
  vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(800)
  vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(600)
  return queued
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('observeMeasuredMenu', () => {
  it('waits for a laid-out trigger instead of pinning the menu to the window top', () => {
    const queued = frames()
    const anchor = document.createElement('button')
    const list = document.createElement('div')
    let anchorBox = box(0, 0, 0, 0)
    vi.spyOn(anchor, 'getBoundingClientRect').mockImplementation(() => anchorBox)
    vi.spyOn(list, 'getBoundingClientRect').mockImplementation(() => box(0, 0, 180, 88))

    const cleanup = observeMeasuredMenu(anchor, list, { side: 'bottom', align: 'end', minWidthFromAnchor: false })
    // An empty box at the origin is a trigger with no layout yet: placing from
    // it would put the card at the top of the window and keep it there.
    expect(list.style.getPropertyValue('--dsh-menu-measured-top')).toBe('')
    expect(list.style.getPropertyValue('--dsh-menu-measured-left')).toBe('')

    anchorBox = box(600, 300, 120, 32)
    queued.shift()?.(0)
    expect(list.style.getPropertyValue('--dsh-menu-measured-top')).toBe('336px')
    expect(list.style.getPropertyValue('--dsh-menu-measured-left')).toBe('540px')
    cleanup()
  })

  it('opens above a trigger with no room below, aligned to its end edge', () => {
    frames()
    const anchor = document.createElement('button')
    const list = document.createElement('div')
    vi.spyOn(anchor, 'getBoundingClientRect').mockImplementation(() => box(600, 540, 120, 32))
    vi.spyOn(list, 'getBoundingClientRect').mockImplementation(() => box(0, 0, 180, 88))

    const cleanup = observeMeasuredMenu(anchor, list, { side: 'bottom', align: 'end', minWidthFromAnchor: false })
    expect(list.style.getPropertyValue('--dsh-menu-measured-top')).toBe('448px')
    expect(list.style.getPropertyValue('--dsh-menu-measured-left')).toBe('540px')
    cleanup()
  })

  it('keeps the menu inside the window margins and clears its placement on cleanup', () => {
    frames()
    const anchor = document.createElement('button')
    const list = document.createElement('div')
    vi.spyOn(anchor, 'getBoundingClientRect').mockImplementation(() => box(780, 300, 40, 32))
    vi.spyOn(list, 'getBoundingClientRect').mockImplementation(() => box(0, 0, 360, 88))

    const cleanup = observeMeasuredMenu(anchor, list, { side: 'bottom', align: 'end', minWidthFromAnchor: true })
    expect(list.style.minWidth).toBe('144px')
    expect(list.style.getPropertyValue('--dsh-menu-measured-left')).toBe('428px')
    cleanup()
    expect(list.style.getPropertyValue('--dsh-menu-measured-top')).toBe('')
    expect(list.style.getPropertyValue('--dsh-menu-measured-left')).toBe('')
    expect(list.style.minWidth).toBe('')
  })
})
