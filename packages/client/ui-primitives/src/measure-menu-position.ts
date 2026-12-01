/** Placement options for a fixed menu in the VS Code Webview. */
export interface MeasuredMenuOptions {
  readonly side: 'top' | 'bottom' | 'right'
  readonly align: 'start' | 'end'
  readonly minWidthFromAnchor: boolean
}

/**
 * Keep a fixed menu attached to its trigger while the page scrolls or resizes.
 *
 * A trigger that has not been laid out yet reports an empty box at the origin.
 * Placing from that box pins the card to the window's top edge — the anchor
 * placement that survives until something resizes the list — so the fit waits
 * for a laid-out trigger instead of trusting the first measurement.
 * @param anchor - existing trigger or point marker.
 * @param list - fixed menu under the document body.
 * @param options - preferred placement and width behavior.
 * @returns cleanup for layout listeners and observation.
 */
export function observeMeasuredMenu(anchor: HTMLElement, list: HTMLElement, options: MeasuredMenuOptions): () => void {
  const view = anchor.ownerDocument.defaultView
  if (view === null) return () => {}
  const margin = 12
  const gap = 4
  /** Frames spent waiting for a laid-out trigger before placing from what exists. */
  const WAIT_FRAMES = 60
  let waited = 0
  const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(value, max))
  const fit = (): void => {
    const anchorBox = anchor.getBoundingClientRect()
    if (anchorBox.width === 0 && anchorBox.height === 0 && anchorBox.top === 0 && anchorBox.left === 0) {
      if (waited < WAIT_FRAMES) {
        waited += 1
        schedule()
      }
      return
    }
    waited = 0
    const overlayTop = list.hasAttribute('data-context-menu') ? 0
      : Number.parseFloat(view.getComputedStyle(list).getPropertyValue('--dsh-frame-overlay-top')) || 0
    const frameTop = Math.max(margin, overlayTop)
    if (options.minWidthFromAnchor) {
      const available = Math.max(0, view.innerWidth - 2 * margin)
      list.style.minWidth = `${Math.min(Math.max(144, anchorBox.width), available)}px`
    }
    const { width, height } = list.getBoundingClientRect()
    const bottom = view.innerHeight - margin
    const right = view.innerWidth - margin
    const below = anchorBox.bottom + gap
    const above = anchorBox.top - gap - height
    const fitsBelow = below + height <= bottom
    const fitsAbove = above >= frameTop
    const onTop = options.side === 'top' ? fitsAbove || !fitsBelow : !fitsBelow && fitsAbove
    const verticalLeft = options.align === 'end' ? anchorBox.right - width : anchorBox.left
    const sideLeft = anchorBox.right + gap
    const otherSide = anchorBox.left - gap - width
    const left = options.side === 'right' ? sideLeft + width <= right ? sideLeft : otherSide : verticalLeft
    const top = options.side === 'right' ? anchorBox.top : onTop ? above : below
    list.style.setProperty('--dsh-menu-measured-top', `${clamp(top, frameTop, bottom - height)}px`)
    list.style.setProperty('--dsh-menu-measured-left', `${clamp(left, margin, right - width)}px`)
  }
  let frame: number | undefined
  const schedule = (): void => {
    frame ??= view.requestAnimationFrame(() => {
      frame = undefined
      fit()
    })
  }
  fit()
  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(schedule)
  observer?.observe(anchor)
  observer?.observe(list)
  view.addEventListener('resize', schedule)
  view.addEventListener('scroll', schedule, true)
  return () => {
    if (frame !== undefined) view.cancelAnimationFrame(frame)
    observer?.disconnect()
    view.removeEventListener('resize', schedule)
    view.removeEventListener('scroll', schedule, true)
    list.style.removeProperty('--dsh-menu-measured-top')
    list.style.removeProperty('--dsh-menu-measured-left')
    list.style.removeProperty('min-width')
  }
}
