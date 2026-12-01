import { useState, type ReactNode } from 'react'
import { Button } from './Button.tsx'
import { Menu } from './Menu.tsx'
import { IconChevronDownOutlineRegular, IconPlusOutlineRegular } from './icons/index.tsx'
import styles from './SplitAddButton.module.css'

/**
 * Render a primary Add action and its adjacent menu of alternate methods.
 * @param props Localized labels, default action, and menu content.
 * @returns The shared Plugins-page Add control.
 */
export function SplitAddButton({ label, menuLabel, disabled = false, onAdd, children }: {
  label: string
  menuLabel: string
  disabled?: boolean
  onAdd: () => void
  children: (dismiss: () => void) => ReactNode
}): ReactNode {
  const [open, setOpen] = useState(false)
  const dismiss = () => { setOpen(false) }
  return <span className={styles.group} role="group" aria-label={label}>
    <Button variant="primary" size="sm" aria-label={label} title={label} className={styles.primary} icon={<IconPlusOutlineRegular size={13} />}
      disabled={disabled} onClick={() => { dismiss(); onAdd() }}><span className={styles.label}>{label}</span></Button>
    <Menu open={open && !disabled} onClose={dismiss} align="end" portal autoFocus listClassName={styles.menu} anchor={
      <Button variant="primary" size="sm" className={styles.more} disabled={disabled} aria-label={menuLabel}
        aria-haspopup="menu" aria-expanded={open && !disabled} onClick={() => { setOpen(!open) }}
        onKeyDown={event => {
          if (!open && event.key === 'ArrowDown') { event.preventDefault(); setOpen(true) }
        }}><IconChevronDownOutlineRegular size={12} aria-hidden /></Button>
    }>{children(dismiss)}</Menu>
  </span>
}
