/** MCP profile editor contributed to the existing Plugins panel. */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Button, IconChevronDownOutlineRegular, IconCodeOutlineRegular,
  IconEditOutlineRegular, IconFolderOpenOutlineRegular, IconGlobeOutlineRegular, IconRefreshOutlineRegular,
  IconSearchOutlineRegular, IconTrashOutlineRegular, IconWarningOutlineRegular, Input, MenuItemButton, Modal,
  SegmentedControl, SplitAddButton, StateDot, Switch, Tag,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { StateDotState } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { SettingsPathOpView } from '@deepseek-ai/dsh-api-remotes/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from './locales/managed-mcp.ts'
import { isMcpName, parseMcpImport, type createManagedMcp, type McpEntry, type ManagedMcpServer } from './managed-mcp.ts'
import css from './ManagedExtensions.module.css'

type Picker = () => Promise<{ path?: string; reason?: string }>
type Props = PropsLocale<'plugins.managedMcp'> & PropsRuntime<'plugins.tab'> & InjectFace<
  ReturnType<typeof createManagedMcp> & { pickExe: Picker | undefined }
>
type Translate = Props['t']
type Transport = McpEntry['transport']
type Draft = { name: string; type: Transport; command: string; cwd: string; args: string; env: string; url: string; headers: string }
type Editor = { name?: string; revision: number; draft: Draft }
type ProbedTool = { name: string; description?: string }
type Probe = { state: 'pending' } | { state: 'failed' } | { state: 'ready'; tools: ProbedTool[]; truncated: boolean }
type Notice = 'conflict' | 'refused' | 'invalid' | 'invalidJson' | 'duplicate' | 'fileFailed' | 'pickerFailed'

function newDraft(name = '', entry?: McpEntry): Draft {
  const lines = (values: Record<string, string> | undefined) =>
    Object.entries(values ?? {}).map(([key, value]) => key + '=' + value).join('\n')
  return { name, type: entry?.transport ?? 'stdio', command: entry?.command ?? '', cwd: entry?.cwd ?? '',
    args: entry?.args?.join('\n') ?? '', env: lines(entry?.env), url: entry?.url ?? '', headers: lines(entry?.headers) }
}

function mapLines(text: string): Record<string, string> | undefined {
  const entries = new Map<string, string>()
  for (const line of text.split(/\r?\n/).filter(line => line.trim() !== '')) {
    const separator = line.indexOf('=')
    const key = line.slice(0, separator).trim()
    if (separator <= 0 || !key || entries.has(key)) return undefined
    entries.set(key, line.slice(separator + 1))
  }
  return Object.fromEntries(entries)
}

function transportFields(draft: Draft): Record<string, string | string[] | Record<string, string>> | undefined {
  if (draft.type === 'stdio') {
    const env = mapLines(draft.env)
    if (!draft.command.trim() || env === undefined) return undefined
    return { command: draft.command.trim(), cwd: draft.cwd.trim(), args: draft.args === '' ? [] : draft.args.split(/\r?\n/), env }
  }
  const url = draft.url.trim()
  const headers = mapLines(draft.headers)
  if (headers === undefined || !URL.canParse(url) || !['http:', 'https:'].includes(new URL(url).protocol)) return undefined
  return { url, headers }
}

/** The glyph for a transport: a command prompt for stdio, a network arm for HTTP. */
function TransportIcon({ type }: { readonly type: Transport }): ReactNode {
  return type === 'stdio' ? <IconCodeOutlineRegular size={22} /> : <IconGlobeOutlineRegular size={22} />
}

/** The dot each live state shows beside its label, or none for a configured server with no runtime row. */
const STATE_DOT = {
  'connected': 'done',
  'disabled': 'idle',
  'connecting': 'ongoing',
  'reconnecting': 'ongoing',
  'failed': 'error',
  'closed': 'idle',
  'waiting-credentials': 'warning',
  'waiting-authorization': 'warning',
} as const satisfies Record<ManagedMcpServer['status']['state'], StateDotState>

/** The copy and tone of one server's state; a configured entry without a runtime row reports configured or disabled. */
function stateOf(row: ManagedMcpServer | undefined, entry: McpEntry | undefined, t: Translate): {
  readonly text: string
  readonly dot: StateDotState | undefined
  readonly count: string | undefined
} {
  if (row === undefined) return { text: t(entry?.enabled === false ? 'disabled' : 'configured'), dot: 'idle', count: undefined }
  return {
    text: t(row.status.state),
    dot: STATE_DOT[row.status.state],
    count: row.status.state === 'connected' ? t('toolCount', { count: String(row.status.toolCount) }) : undefined,
  }
}

/** One server's endpoint, as its card and page describe it. */
function endpointOf(entry: McpEntry | undefined): string | undefined {
  return entry === undefined ? undefined : entry.transport === 'stdio' ? entry.command : entry.url
}

function StateLabel({ state, className }: {
  readonly state: ReturnType<typeof stateOf>
  readonly className?: string | undefined
}): ReactNode {
  return (
    <span className={className === undefined ? css.meta : `${css.meta} ${className}`}>
      {state.dot === undefined ? null : <StateDot state={state.dot} />}
      <span>{state.text}</span>
      {state.count === undefined ? null : <span>{state.count}</span>}
    </span>
  )
}

/**
 * Render the live server directory, connection detail, and profile editor.
 * @param props Localized UI and callbacks supplied by the plugin registration.
 * @returns The MCP tab.
 */
export function ManagedMcpTab({ t, useMcpConfiguration, useMcpStatus, write, probe, isInherited, pickExe }: Props) {
  const settings = useMcpConfiguration(snapshot => snapshot)
  const live = useMcpStatus(snapshot => snapshot)
  const [selected, select] = useState<string>()
  const [editor, setEditor] = useState<Editor>()
  const [importer, setImporter] = useState<{ revision: number; text: string }>()
  const [dropActive, setDropActive] = useState(false)
  const fileRead = useRef(0)
  const [confirm, setConfirm] = useState(false)
  const [query, setQuery] = useState('')
  const [toolQuery, setToolQuery] = useState('')
  const [notice, setNotice] = useState<Notice>()
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Probe>()
  const pendingProbe = useRef<AbortController | undefined>(undefined)
  const revision = settings.revision
  const entries = settings.value?.servers ?? {}
  const writable = settings.writable && revision !== undefined
  const current = selected === undefined || !Object.hasOwn(entries, selected) ? undefined : entries[selected]
  const runtime = live.rows.find(row => row.name === selected)
  const selectedExists = selected !== undefined && (runtime !== undefined || current !== undefined)
  const allNames = [...new Set([...Object.keys(entries), ...live.rows.map(row => row.name)])]
  const matches = allNames.filter(name => name.toLowerCase().includes(query.trim().toLowerCase()))
  const parsed = importer === undefined || importer.text.trim() === '' ? undefined : parseMcpImport(importer.text)
  const duplicate = parsed?.some(([name]) => allNames.includes(name)) === true
  const toolFilter = toolQuery.trim().toLowerCase()
  const matchingTools = result?.state === 'ready' ? result.tools.filter(tool =>
    tool.name.toLowerCase().includes(toolFilter) || tool.description?.toLowerCase().includes(toolFilter)) : []
  const currentState = stateOf(runtime, current, t)
  useEffect(() => () => pendingProbe.current?.abort(), [])

  const clearProbe = () => { pendingProbe.current?.abort(); pendingProbe.current = undefined; setResult(undefined); setToolQuery('') }
  const navigate = (name?: string) => { clearProbe(); select(name); setNotice(undefined) }
  const openImporter = () => {
    if (!writable) return
    setNotice(undefined)
    setImporter({ revision, text: '' })
  }
  const closeImporter = () => {
    fileRead.current++
    setDropActive(false)
    setImporter(undefined)
    setNotice(undefined)
  }
  const readImport = async (file: File) => {
    const request = ++fileRead.current
    setNotice(undefined)
    try {
      const text = await file.text()
      if (request === fileRead.current) setImporter(current => current === undefined ? undefined : { ...current, text })
    } catch {
      if (request === fileRead.current) setNotice('fileFailed')
    }
  }
  const beginEdit = (name?: string, command?: string, type?: Transport) => {
    if (!writable) return
    const draft = newDraft(name, name === undefined ? undefined : current)
    if (type !== undefined) draft.type = type
    if (command !== undefined) {
      draft.command = command
      const proposed = command.split(/[/\\]/).pop()?.replace(/\.exe$/i, '') ?? ''
      if (isMcpName(proposed) && !allNames.includes(proposed)) draft.name = proposed
    }
    setNotice(undefined)
    setEditor({ revision, draft, ...(name === undefined ? {} : { name }) })
  }
  const chooseExe = async (inEditor = false) => {
    const target = editor
    try {
      const answer = await pickExe?.()
      if (answer?.path !== undefined) {
        const path = answer.path
        if (inEditor) setEditor(current => current === target && current !== undefined
          ? { ...current, draft: { ...current.draft, command: path } } : current)
        else beginEdit(undefined, path)
      } else if (answer?.reason !== 'cancelled') {
        if (!inEditor) beginEdit()
        setNotice('pickerFailed')
      }
    } catch {
      if (!inEditor) beginEdit()
      setNotice('pickerFailed')
    }
  }
  const mutate = async (ops: SettingsPathOpView[], expectedRevision: number, done: () => void) => {
    setBusy(true); setNotice(undefined)
    try {
      const result = await write(ops, expectedRevision)
      if (result === 'saved') done()
      else setNotice(result)
    } catch {
      setNotice('refused')
    } finally { setBusy(false) }
  }
  const save = (target: Editor) => {
    const name = target.draft.name.trim()
    const fields = transportFields(target.draft)
    if (!isMcpName(name) || fields === undefined) { setNotice('invalid'); return }
    if (target.name === undefined && allNames.includes(name)) { setNotice('duplicate'); return }
    const path = ['servers', name]
    const before = newDraft(name, current)
    const unchanged = (field: string): boolean => {
      if (field === 'command' || field === 'cwd' || field === 'args' || field === 'env' || field === 'url' || field === 'headers') {
        return before[field] === target.draft[field]
      }
      return false
    }
    const ops: SettingsPathOpView[] = target.name === undefined
      ? [{ op: 'set', path, value: { transport: target.draft.type, enabled: false, ...fields } }]
      : Object.entries(fields).filter(([key]) => !unchanged(key)).map(([key, value]) => ({ op: 'set', path: [...path, key], value }))
    if (ops.length === 0) { setEditor(undefined); return }
    void mutate(ops, target.revision, () => { setEditor(undefined); clearProbe(); if (target.name === undefined) select(name) })
  }
  const runProbe = async (name: string) => {
    const controller = new AbortController()
    pendingProbe.current?.abort()
    pendingProbe.current = controller
    setToolQuery(''); setResult({ state: 'pending' })
    try {
      const answer = await probe(name, controller.signal)
      if (!controller.signal.aborted) {
        const ready = answer.ok && answer.value.ok && answer.value.closeConfirmed
          && answer.value.cleanupError === undefined
        setResult(ready
          ? { state: 'ready', tools: answer.value.tools ?? answer.value.toolNames.map(name => ({ name })), truncated: answer.value.truncated }
          : { state: 'failed' })
      }
    } catch {
      if (!controller.signal.aborted) setResult({ state: 'failed' })
    }
  }
  const toggle = (name: string, enabled: boolean) => {
    if (revision === undefined) return
    void mutate([{ op: 'set', path: ['servers', name, 'enabled'], value: enabled }], revision, clearProbe)
  }
  const search = (
    <Input className={css.search as string} type="search" aria-label={t('search')} placeholder={t('search')} value={query}
      icon={<IconSearchOutlineRegular size={14} />} onChange={(event) => { setQuery(event.currentTarget.value) }} />
  )
  const message = notice === undefined ? null : <p className={css.error} role="alert">{t(notice)}</p>

  const editorPage = (target: Editor): ReactNode => (
    <div className={css.detail}>
      <button type="button" className={css.crumb} onClick={() => { setEditor(undefined); setNotice(undefined) }}>
        <IconChevronDownOutlineRegular className={css.crumbIcon} aria-hidden="true" />
        <span>{t(target.name === undefined ? 'back' : 'detailBack')}</span>
      </button>
      <div className={css.detailHead}>
        <span className={css.icon} aria-hidden="true"><IconEditOutlineRegular size={22} /></span>
        <div className={css.detailActions}>
          <Button variant="outline" size="sm" disabled={busy} onClick={() => { setEditor(undefined); setNotice(undefined) }}>{t('cancel')}</Button>
          <Button variant="primary" size="sm" type="submit" form="dsh-mcp-editor"
            disabled={busy || target.draft.name.trim() === '' || transportFields(target.draft) === undefined}>{t('save')}</Button>
        </div>
      </div>
      <div className={css.detailMain}>
        <h2 className={css.detailTitle}>{t(target.name === undefined ? 'add' : 'edit')}</h2>
        <p className={css.detailDescription}>{t(target.name === undefined ? 'addHint' : 'editHint')}</p>
      </div>
      {message}
      <McpEditor key={target.name ?? 'new'} t={t} editor={target} setEditor={setEditor} locked={busy || !writable}
        pickExe={pickExe === undefined ? undefined : () => { void chooseExe(true) }} save={() => { save(target) }} />
    </div>
  )

  const detailPage = (): ReactNode => {
    const entry = current
    const endpoint = endpointOf(entry)
    const args = entry?.args ?? []
    const envNames = Object.keys(entry?.env ?? {})
    const headerNames = Object.keys(entry?.headers ?? {})
    const inherited = selected !== undefined && isInherited(settings.base, selected)
    return (
      <div className={css.detail} data-mcp-detail={selected}>
        <button type="button" className={css.crumb} onClick={() => { navigate() }}>
          <IconChevronDownOutlineRegular className={css.crumbIcon} aria-hidden="true" />
          <span>{t('back')}</span>
        </button>
        <div className={css.detailHead}>
          <span className={css.icon} aria-hidden="true">{TransportIcon({ type: entry?.transport ?? 'stdio' })}</span>
          <div className={css.detailActions}>
            <Button variant="outline" size="sm" icon={<IconRefreshOutlineRegular size={13} />}
              disabled={busy || live.state !== 'ready' || runtime === undefined || result?.state === 'pending'}
              onClick={() => { void runProbe(selected ?? '') }}>{t('probe')}</Button>
            {entry !== undefined && writable
              ? <Button variant="outline" size="sm" icon={<IconEditOutlineRegular size={13} />} disabled={busy}
                onClick={() => { clearProbe(); beginEdit(selected) }}>{t('edit')}</Button>
              : null}
            {entry !== undefined && writable && !inherited
              ? <Button variant="outline" size="sm" className={css.danger} icon={<IconTrashOutlineRegular size={13} />}
                disabled={busy} onClick={() => { setConfirm(true) }}>{t('remove')}</Button>
              : null}
            {entry !== undefined && writable
              ? <Switch checked={entry.enabled} label={t('enable')} disabled={busy || result?.state === 'pending'}
                onChange={(enabled) => { toggle(selected ?? '', enabled) }} />
              : null}
          </div>
        </div>
        <div className={css.detailMain}>
          <div className={css.detailTitleRow}>
            <h2 className={css.detailTitle}>{selected}</h2>
            {entry === undefined ? null : <Tag tone="neutral">{t(entry.transport === 'stdio' ? 'stdio' : 'http')}</Tag>}
            {entry === undefined ? <Tag tone="neutral">{t('sourcePlugin')}</Tag> : null}
          </div>
          {endpoint === undefined
            ? entry === undefined ? <p className={css.detailDescription}>{t('pluginHint')}</p> : null
            : <p className={css.detailDescription}>{endpoint}</p>}
          <StateLabel state={currentState} />
        </div>
        {!writable ? <p className={css.notice} role="note"><IconWarningOutlineRegular size={14} aria-hidden="true" /><span className={css.noticeText}>{t('readOnly')}</span></p> : null}
        {entry?.enabled === false ? <p className={css.notice} role="note"><IconWarningOutlineRegular size={14} aria-hidden="true" /><span className={css.noticeText}>{t('disabledNotice')}</span></p> : null}
        {message}
        <div className={css.detailSections}>
          <section className={css.detailSection}>
            <div className={css.sectionHead}><h3 className={css.sectionTitle}>{t('connection')}</h3></div>
            <dl className={css.facts}>
              {entry === undefined
                ? null
                : <div><dt>{t('type')}</dt><dd>{t(entry.transport === 'stdio' ? 'stdio' : 'http')}</dd></div>}
              {entry === undefined
                ? null
                : (
                  <div>
                    <dt>{t(entry.transport === 'stdio' ? 'command' : 'url')}</dt>
                    <dd><code>{endpoint ?? '—'}</code></dd>
                  </div>
                )}
              {entry?.transport === 'stdio'
                ? <div><dt>{t('arguments')}</dt><dd>{args.length === 0 ? t('none') : <code>{args.join(' ')}</code>}</dd></div>
                : null}
              {entry?.transport === 'stdio' && entry.cwd !== undefined && entry.cwd !== ''
                ? <div><dt>{t('cwd')}</dt><dd><code>{entry.cwd}</code></dd></div>
                : null}
              {entry?.transport === 'stdio'
                ? <div><dt>{t('env')}</dt><dd>{envNames.length === 0 ? t('none') : envNames.join(', ')}</dd></div>
                : null}
              {entry?.transport === 'streamable-http'
                ? <div><dt>{t('headers')}</dt><dd>{headerNames.length === 0 ? t('none') : headerNames.join(', ')}</dd></div>
                : null}
              <div><dt>{t('source')}</dt><dd>{entry === undefined ? t('sourcePlugin') : t('sourceProfile')}</dd></div>
            </dl>
          </section>
          <section className={css.detailSection}>
            <div className={css.sectionHead}>
              <h3 className={css.sectionTitle}>{t('tools')}</h3>
              {result?.state === 'ready'
                ? <span className={css.sectionCount}>{result.tools.length}</span>
                : null}
              {result?.state === 'ready'
                ? (
                  <div className={css.sectionTools}>
                    <Input className={css.sectionSearch as string} type="search" aria-label={t('toolSearch')} placeholder={t('toolSearch')}
                      value={toolQuery} icon={<IconSearchOutlineRegular size={14} />}
                      onChange={(event) => { setToolQuery(event.currentTarget.value) }} />
                  </div>
                )
                : null}
            </div>
            {result?.state === 'pending' ? <p className={css.meta} role="status"><StateDot state="ongoing" /><span>{t('waiting')}</span></p> : null}
            {result?.state === 'failed'
              ? (
                <div className={css.failure}>
                  <p className={css.error} role="alert"><IconWarningOutlineRegular size={14} aria-hidden="true" />{t('probeFailed')}</p>
                  <Button variant="outline" size="sm" disabled={busy || runtime === undefined} onClick={() => { void runProbe(selected ?? '') }}>{t('retry')}</Button>
                </div>
              )
              : null}
            {result === undefined ? <p className={css.toolEmpty}>{t('toolHint')}</p> : null}
            {result?.state === 'ready' && entry?.enabled === false ? <p className={css.notice} role="note"><span className={css.noticeText}>{t('probeOnly')}</span></p> : null}
            {result?.state === 'ready' && result.truncated ? <p className={css.formNote}>{t('truncated')}</p> : null}
            {result?.state === 'ready'
              ? (
                <ul className={css.toolList}>
                  {matchingTools.map(tool => (
                    <li key={tool.name} className={css.toolRow}>
                      <code>{tool.name}</code>
                      {tool.description === undefined ? null : <small>{tool.description}</small>}
                    </li>
                  ))}
                </ul>
              )
              : null}
            {result?.state === 'ready' && matchingTools.length === 0 ? <p className={css.toolEmpty}>{t('noTools')}</p> : null}
          </section>
        </div>
      </div>
    )
  }

  const listPage = (): ReactNode => (
    <>
      <div className={css.toolbar}>
        {search}
        <div className={css.actions}>
          <SplitAddButton label={t('json')} menuLabel={t('methods')} disabled={!writable || busy} onAdd={openImporter}>
            {dismiss => <>
              {pickExe !== undefined && <MenuItemButton
                icon={<IconFolderOpenOutlineRegular size={14} />}
                onSelect={() => { dismiss(); void chooseExe() }}>
                <span className={css.menuText}>{t('exe')}<small>{t('exeHint')}</small></span>
              </MenuItemButton>}
              <MenuItemButton icon={<IconEditOutlineRegular size={14} />} onSelect={() => { dismiss(); beginEdit() }}>
                <span className={css.menuText}>{t('localCommand')}<small>{t('localCommandHint')}</small></span>
              </MenuItemButton>
              <MenuItemButton icon={<IconGlobeOutlineRegular size={14} />} onSelect={() => { dismiss(); beginEdit(undefined, undefined, 'streamable-http') }}>
                <span className={css.menuText}>{t('http')}<small>{t('remoteHint')}</small></span>
              </MenuItemButton>
            </>}
          </SplitAddButton>
        </div>
      </div>
      {live.state === 'offline'
        ? <p className={css.notice} role="status"><IconWarningOutlineRegular size={14} aria-hidden="true" /><span className={css.noticeText}>{t('offline')}</span></p>
        : null}
      {live.state === 'loading' && allNames.length > 0
        ? <p className={css.meta} role="status"><StateDot state="ongoing" /><span>{t('loading')}</span></p>
        : null}
      {live.state === 'loading' && allNames.length === 0
        ? <ServerSkeleton label={t('loading')} />
        : (
          <>
            <ul className={css.cards}>
              {matches.map((name) => {
                const row = live.rows.find(item => item.name === name)
                const entry = Object.hasOwn(entries, name) ? entries[name] : undefined
                const state = stateOf(row, entry, t)
                return (
                  <li key={name} className={css.card} data-mcp-server={name}>
                    <span className={css.icon} aria-hidden="true"><TransportIcon type={entry?.transport ?? 'stdio'} /></span>
                    <div className={css.main}>
                      <div className={css.titleRow}>
                        <button type="button" className={css.cardOpen} onClick={() => { navigate(name) }}>{name}</button>
                        {entry === undefined ? null : <Tag tone="neutral">{t(entry.transport === 'stdio' ? 'stdio' : 'http')}</Tag>}
                        {entry === undefined ? <Tag tone="neutral">{t('sourcePlugin')}</Tag> : null}
                      </div>
                      <span className={css.description}>{endpointOf(entry) ?? t('pluginHint')}</span>
                      <StateLabel state={state} />
                    </div>
                    {entry !== undefined && writable
                      ? <div className={css.cardEnd}><Switch checked={entry.enabled} label={t('enable')}
                        disabled={busy} onChange={(enabled) => { toggle(name, enabled) }} /></div>
                      : null}
                  </li>
                )
              })}
            </ul>
            {live.state === 'ready' && allNames.length === 0
              ? (
                <div className={css.empty}>
                  <p className={css.emptyTitle}>{t('emptyList')}</p>
                  <p className={css.emptyText}>{t('emptyListHint')}</p>
                  <Button variant="primary" size="sm" disabled={!writable} onClick={openImporter}>{t('json')}</Button>
                </div>
              )
              : null}
            {live.state === 'ready' && allNames.length > 0 && matches.length === 0
              ? (
                <div className={css.empty}>
                  <p className={css.emptyTitle}>{t('noMatch')}</p>
                  <Button variant="outline" size="sm" onClick={() => { setQuery('') }}>{t('clearSearch')}</Button>
                </div>
              )
              : null}
          </>
        )}
    </>
  )

  return <div className={css.tab} data-managed-tab="mcp">
    {editor !== undefined ? editorPage(editor) : selectedExists ? detailPage() : listPage()}
    {importer !== undefined && <ImportDialog t={t} busy={busy} text={importer.text} parsed={parsed} duplicate={duplicate}
      dropActive={dropActive} setDropActive={setDropActive} setText={(text) => {
        fileRead.current++
        setImporter({ ...importer, text }); setNotice(undefined)
      }} readImport={(file) => { void readImport(file) }} notice={notice} close={closeImporter}
      apply={() => {
        if (parsed === undefined || duplicate) return
        void mutate(parsed.map(([name, entry]) => ({ op: 'set', path: ['servers', name], value: { ...entry } })),
          importer.revision, () => { closeImporter(); setQuery('') })
      }} />}
    {confirm && <Modal open title={t('confirmRemove')} description={selected ?? ''} closeLabel={t('close')}
      onClose={() => { if (!busy) setConfirm(false) }} footer={<>
        <Button variant="outline" disabled={busy} onClick={() => { setConfirm(false) }}>{t('cancel')}</Button>
        <Button className={css.danger} disabled={busy} onClick={() => {
          if (revision === undefined || selected === undefined) return
          void mutate([{ op: 'unset', path: ['servers', selected] }], revision, () => { setConfirm(false); navigate() })
        }}>{t('remove')}</Button>
      </>}>
      <div className={css.dialogBody}>
        <dl className={css.facts}>
          {current === undefined ? null : <div><dt>{t('type')}</dt><dd>{t(current.transport === 'stdio' ? 'stdio' : 'http')}</dd></div>}
          {endpointOf(current) === undefined ? null : <div><dt>{t(current?.transport === 'stdio' ? 'command' : 'url')}</dt><dd><code>{endpointOf(current)}</code></dd></div>}
        </dl>
        <p className={css.formNote}>{t('removeHint')}</p>
      </div>
    </Modal>}
  </div>
}

/** First-read placeholders in the server card layout. */
function ServerSkeleton({ label }: { readonly label: string }): ReactNode {
  return (
    <ul className={css.cards} role="status" aria-label={label} aria-busy="true">
      {[0, 1, 2].map(index => (
        <li key={index} className={css.card} aria-hidden="true">
          <span className={`${css.icon} ${css.skeletonFill}`} />
          <div className={css.main}>
            <span className={`${css.skeletonBar} ${css.skeletonTitle} ${css.skeletonFill}`} />
            <span className={`${css.skeletonBar} ${css.skeletonDescription} ${css.skeletonFill}`} />
            <span className={`${css.skeletonBar} ${css.skeletonMeta} ${css.skeletonFill}`} />
          </div>
        </li>
      ))}
    </ul>
  )
}

/** The transport form: identity, the transport fields, and its advanced fields. */
function McpEditor({ t, editor, setEditor, locked, pickExe, save }: {
  t: Translate
  editor: Editor
  setEditor: (value: Editor) => void
  locked: boolean
  pickExe: (() => void) | undefined
  save: () => void
}) {
  const d = editor.draft
  const set = (key: keyof Draft, value: string) => { setEditor({ ...editor, draft: { ...d, [key]: value } }) }
  const nameField = (
    <label className={css.field}>
      <span className={css.fieldLabel}>{t('name')}</span>
      <Input value={d.name} readOnly={editor.name !== undefined} aria-label={t('name')}
        onChange={(event) => { set('name', event.currentTarget.value) }} />
      {editor.name === undefined ? <span className={css.fieldHint}>{t('nameHint')}</span> : null}
    </label>
  )
  const area = (label: 'args' | 'env' | 'headers') => (
    <label className={css.field}>
      <span className={css.fieldLabel}>{t(label)}</span>
      <textarea value={d[label]} rows={3} aria-label={t(label)} onChange={(event) => { set(label, event.currentTarget.value) }} />
    </label>
  )
  return <form id="dsh-mcp-editor" onSubmit={(event) => { event.preventDefault(); if (!locked) save() }}>
    <div className={css.detailSections}>
      <section className={css.detailSection}>
        <div className={css.sectionHead}><h3 className={css.sectionTitle}>{t('server')}</h3></div>
        <div className={css.fields}>{nameField}</div>
      </section>
      <section className={css.detailSection}>
        <div className={css.sectionHead}><h3 className={css.sectionTitle}>{t('connection')}</h3></div>
        <div className={css.fields}>
          {editor.name === undefined
            ? (
              <div className={`${css.field} ${css.transportField}`}>
                <span className={css.fieldLabel}>{t('type')}</span>
                <SegmentedControl id="dsh-mcp-transport" value={d.type} label={t('type')} disabled={locked}
                  options={[
                    { value: 'stdio', label: t('stdio') },
                    { value: 'streamable-http', label: t('http') },
                  ]} onChange={(value) => { set('type', value) }} />
              </div>
            )
            : <div className={css.field}><span className={css.fieldLabel}>{t('type')}</span><span><Tag tone="neutral">{t(d.type === 'stdio' ? 'stdio' : 'http')}</Tag></span></div>}
          {d.type === 'stdio'
            ? (
              <>
                <div className={css.commandRow}>
                  <label className={css.field}>
                    <span className={css.fieldLabel}>{t('command')}</span>
                    <Input value={d.command} aria-label={t('command')} onChange={(event) => { set('command', event.currentTarget.value) }} />
                  </label>
                  {pickExe === undefined ? null : <Button variant="outline" size="sm" type="button" disabled={locked} onClick={pickExe}>{t('exe')}</Button>}
                </div>
                {area('args')}
              </>
            )
            : (
              <label className={css.field}>
                <span className={css.fieldLabel}>{t('url')}</span>
                <Input value={d.url} aria-label={t('url')} onChange={(event) => { set('url', event.currentTarget.value) }} />
              </label>
            )}
        </div>
      </section>
      <section className={css.detailSection}>
        <div className={css.sectionHead}><h3 className={css.sectionTitle}>{t('advanced')}</h3></div>
        <div className={css.fields}>
          {d.type === 'stdio'
            ? (
              <>
                <label className={css.field}>
                  <span className={css.fieldLabel}>{t('cwd')}</span>
                  <Input value={d.cwd} aria-label={t('cwd')} onChange={(event) => { set('cwd', event.currentTarget.value) }} />
                </label>
                {area('env')}
              </>
            )
            : area('headers')}
        </div>
      </section>
    </div>
    <p className={css.formNote}>{editor.name === undefined ? t('disabledHint') : t('editHint')}</p>
  </form>
}

/** The JSON import dialog: read a file or paste, preview the servers, then import them disabled. */
function ImportDialog({ t, busy, text, parsed, duplicate, dropActive, setDropActive, setText, readImport, notice, close, apply }: {
  t: Translate
  busy: boolean
  text: string
  parsed: [string, McpEntry][] | undefined
  duplicate: boolean
  dropActive: boolean
  setDropActive: (active: boolean) => void
  setText: (text: string) => void
  readImport: (file: File) => void
  notice: Notice | undefined
  close: () => void
  apply: () => void
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  return <Modal open title={t('json')} description={t('jsonHint')} closeLabel={t('close')} className={css.dialog ?? ''}
    onClose={() => { if (!busy) close() }} footer={<>
      <Button variant="outline" disabled={busy} onClick={close}>{t('cancel')}</Button>
      <Button variant="primary" disabled={busy || parsed === undefined || duplicate} onClick={apply}>{t('import')}</Button>
    </>}>
    <div className={css.dialogBody}>
      <div className={css.dropZone} data-active={dropActive} onDragOver={(event) => {
        event.preventDefault()
        if (!busy) setDropActive(true)
      }} onDragLeave={() => { setDropActive(false) }} onDrop={(event) => {
        event.preventDefault(); setDropActive(false)
        const [file] = event.dataTransfer.files
        if (!busy && file !== undefined) readImport(file)
      }}>
        <span>{t('dropJson')}</span>
        <div className={css.dropZoneActions}>
          <input ref={fileInput} className={css.visuallyHidden} aria-label={t('chooseFile')} tabIndex={-1}
            type="file" accept=".json,application/json" disabled={busy} onChange={(event) => {
              const file = event.currentTarget.files?.[0]
              event.currentTarget.value = ''
              if (file !== undefined) readImport(file)
            }} />
          <Button type="button" variant="outline" size="sm" disabled={busy}
            onClick={() => { fileInput.current?.click() }}>{t('chooseFile')}</Button>
        </div>
      </div>
      <label className={css.field}>
        <span className={css.fieldLabel}>{t('paste')}</span>
        <textarea rows={7} value={text} disabled={busy} aria-label={t('paste')} onChange={(event) => { setText(event.currentTarget.value) }} />
      </label>
      {text.trim() !== '' && parsed === undefined ? <p className={css.error} role="alert">{t('invalidJson')}</p> : null}
      {duplicate ? <p className={css.error} role="alert">{t('duplicate')}</p> : null}
      {parsed !== undefined
        ? (
          <section className={css.detailSection}>
            <div className={css.sectionHead}>
              <h3 className={css.sectionTitle}>{t('importPreview')}</h3>
              <span className={css.sectionCount}>{parsed.length}</span>
            </div>
            <ul className={css.previewList}>
              {parsed.map(([name, entry]) => (
                <li key={name} className={css.previewRow}>
                  <span className={css.icon} aria-hidden="true"><TransportIcon type={entry.transport} /></span>
                  <span className={css.previewMain}>
                    <strong>{name}</strong>
                    <small className={css.previewMeta}>
                      <span>{t(entry.transport === 'stdio' ? 'stdio' : 'http')}</span>
                      {entry.transport === 'stdio' && entry.command !== undefined ? <span>{entry.command}</span> : null}
                      {entry.transport === 'streamable-http' && entry.url !== undefined ? <span>{entry.url}</span> : null}
                    </small>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )
        : null}
      {notice === undefined ? null : <p className={css.error} role="alert">{t(notice)}</p>}
    </div>
  </Modal>
}
