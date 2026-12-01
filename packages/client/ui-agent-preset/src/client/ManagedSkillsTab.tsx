/** Skills from the bound VS Code project and the global catalog. */
import { useEffect, useRef, useState } from 'react'
import {
  Button, DetailDocument, detailDocumentState, IconChevronDownOutlineRegular, IconEllipsisOutlineRegular,
  IconPlusOutlineRegular, IconRefreshOutlineRegular, IconSearchOutlineRegular, IconSkillOutlineRegular,
  IconWarningOutlineRegular, Input, Menu, Tag, useDetailDocumentLabels,
} from '@deepseek-ai/dsh-client-ui-primitives'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import type { UiWorkspace } from '@deepseek-ai/dsh-client-ui-workspace/client'
import css from './ManagedExtensions.module.css'

interface Skill {
  readonly name: string
  readonly description: string
  readonly source: string
  readonly path?: string
  readonly content?: string
}
type Props = PropsLocale<'plugins.managedSkills'> & PropsRuntime<'plugins.tab'> & InjectFace<{
  projectPath: string | null
  launchWorkspacePath: string | undefined
  start: (name: string, workspaceId: Parameters<UiWorkspace['startSession']>[0]) => void
  openSkillFile: ((path: string, reveal: boolean) => Promise<void>) | undefined
}>
type ErrorKey = 'failed' | 'openFailed' | 'copyFailed' | 'detailFailed'
type SkillScope = 'global' | 'project'

/**
 * Display the real Skill catalog; route creation and use through DSH's session UI.
 * @param props Scoped workspace, localized strings, and carrier navigation.
 * @returns The Skill catalog and the selected skill's page.
 */
export function ManagedSkillsTab({ t, start, projectPath, launchWorkspacePath, openSkillFile, useWorkspaces }: Props) {
  const workspaces = useWorkspaces(snapshot => snapshot.items)
  const workspace = workspaces.find(item => item.path.replaceAll('\\', '/').toLowerCase() === (launchWorkspacePath ?? projectPath)?.replaceAll('\\', '/').toLowerCase())
  const [scope, setScope] = useState<SkillScope>('global')
  const [query, setQuery] = useState('')
  const [skills, setSkills] = useState<readonly Skill[]>()
  const [listFailed, setListFailed] = useState(false)
  const [selected, setSelected] = useState<Skill>()
  const [detail, setDetail] = useState<Skill>()
  const [detailFailed, setDetailFailed] = useState(false)
  const [actionError, setActionError] = useState<ErrorKey>()
  const [copied, setCopied] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [menu, setMenu] = useState(false)
  const [scopeMenu, setScopeMenu] = useState(false)
  const detailRequest = useRef<AbortController>()
  const activeScope: SkillScope = projectPath === null ? 'global' : scope
  const cwd = activeScope === 'project' ? projectPath ?? '' : ''
  const projectName = projectPath?.split(/[/\\]/).filter(Boolean).pop() ?? t('project')
  const labels = useDetailDocumentLabels({
    title: t('instructions'), loading: t('loadingDetail'), retry: t('retry'), copy: t('copy'), copied: t('copied'),
    codeBlock: t('codeBlock'), wrap: t('wrap'), unwrap: t('unwrap'), footnotes: t('footnotes'),
  })

  useEffect(() => {
    const controller = new AbortController()
    const url = 'api/vscode.skills?' + new URLSearchParams({ cwd, scope: activeScope })
    setListFailed(false)
    void fetch(url, { signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error('skill-catalog')
      const items = await response.json() as Skill[]
      if (!controller.signal.aborted) setSkills(items.filter(skill => skill.source.startsWith('project-') === (activeScope === 'project')))
    }).catch(() => { if (!controller.signal.aborted) setListFailed(true) })
    return () => { controller.abort(); detailRequest.current?.abort() }
  }, [cwd, activeScope, refresh])

  const open = (skill: Skill) => {
    detailRequest.current?.abort()
    const controller = new AbortController()
    detailRequest.current = controller
    setSelected(skill)
    setDetail(undefined)
    setDetailFailed(false)
    setActionError(undefined)
    setCopied(false)
    void fetch('api/vscode.skills?' + new URLSearchParams({ cwd, scope: activeScope, name: skill.name }), { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('skill-detail')
        const result = await response.json() as Skill
        if (!controller.signal.aborted) setDetail(result)
      }).catch(() => { if (!controller.signal.aborted) setDetailFailed(true) })
  }
  const retryDetail = () => {
    if (selected === undefined) return
    open(selected)
  }
  const close = () => {
    detailRequest.current?.abort()
    setMenu(false)
    setSelected(undefined)
    setDetail(undefined)
    setDetailFailed(false)
    setCopied(false)
    setActionError(undefined)
  }
  const changeScope = (next: SkillScope) => {
    if (next === activeScope) return
    close()
    setSkills(undefined)
    setRefresh(refresh + 1)
    setScope(next)
  }
  const reload = () => {
    setListFailed(false)
    setSkills(undefined)
    setRefresh(refresh + 1)
  }
  const workspaceId = workspace?.workspaceId
  const matches = (skills ?? []).filter(skill => (skill.name + ' ' + skill.description).toLowerCase().includes(query.trim().toLowerCase()))
  const sourceTag = (source: string): string => source === 'bundled'
    ? t('system')
    : source.startsWith('project-') ? t('project') : t('personal')
  const topic = detail ?? selected
  const documentState = detailFailed
    ? detailDocumentState({ status: 'error', message: t('detailFailed') })
    : detailDocumentState(detail === undefined
      ? undefined
      : { status: 'ready', markdown: detail.content === '' ? undefined : detail.content })
  const search = (
    <Input className={css.search as string} type="search" aria-label={t('search')} placeholder={t('search')} value={query}
      icon={<IconSearchOutlineRegular size={14} />} onChange={event => { setQuery(event.currentTarget.value) }} />
  )
  const scopeControl = (
    <Menu open={scopeMenu} onClose={() => { setScopeMenu(false) }} portal autoFocus selectedId={activeScope}
      items={[
        { id: 'global', label: t('global') },
        ...projectPath === null ? [] : [{ id: 'project', label: projectName }],
      ]}
      onSelect={id => { setScopeMenu(false); changeScope(id as SkillScope) }}
      anchor={(
        <Button variant="ghost" size="sm" className={css.scopeButton} aria-haspopup="menu" aria-expanded={scopeMenu}
          aria-label={t('workspace')} onClick={() => { setScopeMenu(!scopeMenu) }}>
          {activeScope === 'global' ? t('global') : projectName}
          <IconChevronDownOutlineRegular size={12} aria-hidden="true" />
        </Button>
      )} />
  )

  if (topic !== undefined) {
    return <div className={css.tab} data-managed-tab="skills">
      <div className={css.detail} data-skill-detail={topic.name}>
        <button type="button" className={css.crumb} onClick={close}>
          <IconChevronDownOutlineRegular className={css.crumbIcon} aria-hidden="true" />
          <span>{t('back')}</span>
        </button>
        <div className={css.detailHead}>
          <span className={css.icon} aria-hidden="true"><IconSkillOutlineRegular size={22} /></span>
          <div className={css.detailActions}>
            {detail === undefined ? null : <Menu open={menu} align="end" portal autoFocus onClose={() => { setMenu(false) }}
              anchor={<Button variant="outline" size="sm" icon={<IconEllipsisOutlineRegular size={14} />} aria-haspopup="menu"
                aria-expanded={menu} aria-label={t('more')} onClick={() => { setMenu(!menu) }} />}
              items={[
                ...(detail.path !== undefined && openSkillFile !== undefined ? [{ id: 'open', label: t('open') }, { id: 'reveal', label: t('reveal') }] : []),
                { id: 'copy', label: t('copyMarkdown') },
              ]} onSelect={id => {
                setMenu(false); setActionError(undefined); setCopied(false)
                if (id === 'copy') {
                  if (navigator.clipboard === undefined) { setActionError('copyFailed'); return }
                  void navigator.clipboard.writeText(detail.content ?? '').then(() => { setCopied(true) }, () => { setActionError('copyFailed') })
                } else if (detail.path !== undefined) {
                  void openSkillFile?.(detail.path, id === 'reveal').catch(() => { setActionError('openFailed') })
                }
              }} />}
            <Button variant="primary" size="sm" disabled={activeScope === 'project' && workspaceId === undefined}
              onClick={() => { start(topic.name, workspaceId) }}>{t('use')}</Button>
          </div>
        </div>
        <div className={css.detailMain}>
          <div className={css.detailTitleRow}>
            <h2 className={css.detailTitle}>{topic.name}</h2>
            {activeScope === 'global' ? <Tag tone="neutral">{sourceTag(topic.source)}</Tag> : null}
          </div>
          <p className={css.detailDescription}>{topic.description}</p>
          {actionError === undefined ? null : <p className={css.error} role="alert">{t(actionError)}</p>}
          {copied ? <p className={css.formNote} role="status">{t('copied')}</p> : null}
        </div>
        <div className={css.detailSections}>
          <section className={css.detailSection}>
            <div className={css.sectionHead}><h3 className={css.sectionTitle}>{t('instructions')}</h3></div>
            <DetailDocument state={documentState} labels={labels} onRetry={retryDetail} />
          </section>
          <section className={css.detailSection}>
            <div className={css.sectionHead}><h3 className={css.sectionTitle}>{t('source')}</h3></div>
            <dl className={css.facts}>
              <div><dt>{t('scope')}</dt><dd>{t(activeScope === 'project' ? 'project' : 'global')}</dd></div>
              <div><dt>{t('source')}</dt><dd>{sourceTag(topic.source)}</dd></div>
              {topic.path === undefined ? null : <div><dt>{t('location')}</dt><dd><code>{topic.path}</code></dd></div>}
            </dl>
          </section>
        </div>
      </div>
    </div>
  }

  return <div className={css.tab} data-managed-tab="skills">
    <div className={css.toolbar}>
      {scopeControl}
      {search}
      <div className={css.actions}>
        <Button variant="outline" size="sm" className={css.toolbarButton} icon={<IconRefreshOutlineRegular size={13} />}
          disabled={skills === undefined && !listFailed} onClick={reload}>{t('refresh')}</Button>
        <Button variant="primary" size="sm" className={css.toolbarButton} icon={<IconPlusOutlineRegular size={13} />}
          disabled={activeScope === 'project' && workspaceId === undefined}
          onClick={() => { start('skill-creator', workspaceId) }}>{t('create')}</Button>
      </div>
    </div>
    {listFailed
      ? (
        <div className={css.failure}>
          <p className={css.error} role="alert"><IconWarningOutlineRegular size={14} aria-hidden="true" />{t('failed')}</p>
          <Button variant="outline" size="sm" onClick={reload}>{t('retry')}</Button>
        </div>
      )
      : null}
    {skills === undefined && !listFailed ? <SkillSkeleton label={t('loading')} /> : null}
    {skills !== undefined && matches.length > 0
      ? (
        <ul className={css.cards}>
          {matches.map(skill => (
            <li key={skill.name} className={css.card} data-skill={skill.name}>
              <span className={css.icon} aria-hidden="true"><IconSkillOutlineRegular size={22} /></span>
              <div className={css.main}>
                <div className={css.titleRow}>
                  <button type="button" className={css.cardOpen} onClick={() => { open(skill) }}>{skill.name}</button>
                  {activeScope === 'global' ? <Tag tone="neutral">{sourceTag(skill.source)}</Tag> : null}
                </div>
                <span className={css.description}>{skill.description}</span>
              </div>
            </li>
          ))}
        </ul>
      )
      : null}
    {skills !== undefined && matches.length === 0
      ? (
        <div className={css.empty}>
          {query.trim() === '' && skills.length === 0
            ? <>
              <p className={css.emptyTitle}>{t(activeScope === 'project' ? 'emptyProject' : 'emptyGlobal')}</p>
              <p className={css.emptyText}>{t(activeScope === 'project' ? 'emptyProjectHint' : 'emptyGlobalHint')}</p>
              <Button variant="primary" size="sm" disabled={activeScope === 'project' && workspaceId === undefined}
                onClick={() => { start('skill-creator', workspaceId) }}>{t('create')}</Button>
            </>
            : <>
              <p className={css.emptyTitle}>{t('noMatch')}</p>
              <Button variant="outline" size="sm" onClick={() => { setQuery('') }}>{t('clearSearch')}</Button>
            </>}
        </div>
      )
      : null}
  </div>
}

/** First-read placeholders in the skill card layout. */
function SkillSkeleton({ label }: { readonly label: string }) {
  return (
    <ul className={css.cards} role="status" aria-label={label} aria-busy="true">
      {[0, 1, 2].map(index => (
        <li key={index} className={css.card} aria-hidden="true">
          <span className={`${css.icon} ${css.skeletonFill}`} />
          <div className={css.main}>
            <span className={`${css.skeletonBar} ${css.skeletonTitle} ${css.skeletonFill}`} />
            <span className={`${css.skeletonBar} ${css.skeletonDescription} ${css.skeletonFill}`} />
          </div>
        </li>
      ))}
    </ul>
  )
}
