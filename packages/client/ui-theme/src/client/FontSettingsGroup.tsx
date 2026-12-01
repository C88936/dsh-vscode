/**
 * Font settings registered into the General section item slot: the text
 * font-size row, whose disclosure button expands a region holding the font
 * row for each role and the code and terminal size rows. The region starts
 * collapsed on every mount.
 */
import { useId, useRef, useState } from 'react'
import { IconChevronDownOutlineRegular, Menu } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale, PropsRuntime, PropsStore } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type { AppearancePreset, FontRole } from '../theme-settings.ts'
import type { createFontRowStore } from './settings-store.ts'
import { FontFamilyRow } from './FontFamilyRow.tsx'
import { FontSizeRow, type FontSizeRowExpander } from './FontSizeRow.tsx'
import css from './FontSettingsGroup.module.css'
import rowCss from './FontSizeRow.module.css'

/** Injected business face: font writes by role. */
export interface FontSettingsInjected {
  /** Save one appearance choice and return whether the Host accepted it. */
  setAppearancePreset: (preset: AppearancePreset) => Promise<boolean>
  /** Change one role's font list (normalized by the theme service). */
  setFontFamily: (role: FontRole, value: string) => void
  /** Change one role's font size (integer px within its FONT_SIZE_SPECS range). */
  setFontSize: (role: FontRole, px: number) => void
}

/** Full component props: runtime share + store share + locale seat + injected face. */
export type FontSettingsGroupProps =
  PropsRuntime<'settings.general.item'> & PropsStore<ReturnType<typeof createFontRowStore>>
  & PropsLocale<'settings.theme'> & FontSettingsInjected

/**
 * Render the text font-size row and its expandable font settings.
 * @param props - composed slot props.
 * @returns the text size row and, when expanded, the font rows.
 */
export function FontSettingsGroup({ setFontFamily, setAppearancePreset, setFontSize, ...shared }: FontSettingsGroupProps) {
  const [open, setOpen] = useState(false)
  const [presetOpen, setPresetOpen] = useState(false)
  const [presetSaveFailed, setPresetSaveFailed] = useState(false)
  const presetRequest = useRef(0)
  const regionId = useId()
  const selected = shared.useStore(state => state.appearancePreset)
  const presetLabel = shared.t('fontPreset.title')
  const choices = [
    { id: 'default', label: shared.t('fontFamily.placeholder') },
    { id: 'codex', label: shared.t('fontPreset.codex') },
  ]
  const selectedLabel = shared.t(selected === 'codex' ? 'fontPreset.codex' : 'fontFamily.placeholder')
  const selectPreset = async (preset: AppearancePreset): Promise<void> => {
    const request = ++presetRequest.current
    setPresetSaveFailed(false)
    try {
      if (await setAppearancePreset(preset)) return
    } catch (error) {
      console.error('Could not save appearance preset', error)
    }
    if (request === presetRequest.current) setPresetSaveFailed(true)
  }
  const family = (role: FontRole) => (
    <FontFamilyRow {...shared} role={role} setFontFamily={(value) => { setFontFamily(role, value) }} />
  )
  const size = (role: FontRole, expander?: FontSizeRowExpander) => (
    <FontSizeRow {...shared} role={role} expander={expander} setFontSize={(px) => { setFontSize(role, px) }} />
  )
  return (
    <div className={css.group}>
      <div className={rowCss.row}>
        <span className={`${rowCss.rowText} ${rowCss.title}`}>{presetLabel}</span>
        <Menu open={presetOpen} onClose={() => { setPresetOpen(false) }} portal align="end"
          items={choices} selectedId={selected}
          onSelect={id => {
            if (id === 'codex' || id === 'default') void selectPreset(id)
            setPresetOpen(false)
          }}
          className={css.presetMenu}
          anchor={(
            <button type="button" className={css.preset} aria-haspopup="menu" aria-expanded={presetOpen}
              aria-label={`${presetLabel}: ${selectedLabel}`} onClick={() => { setPresetOpen(value => !value) }}>
              <span>{selectedLabel}</span>
              <IconChevronDownOutlineRegular className={css.chevron} aria-hidden="true" />
            </button>
          )} />
      </div>
      {presetSaveFailed && <p className={css.presetError} role="alert">{shared.t('fontPreset.saveFailed')}</p>}
      {size('text', { open, controls: regionId, onToggle: () => { setOpen(value => !value) } })}
      {open && (
        <div id={regionId}>
          {family('text')}
          {family('code')}
          {size('code')}
          {family('terminal')}
          {size('terminal')}
        </div>
      )}
    </div>
  )
}
