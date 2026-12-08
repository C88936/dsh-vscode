/** Skills from the bound VS Code project, the DSH Workspaces, and the global catalog. */
import { useEffect, useRef, useState } from 'react'
import {
  Button, DetailDocument, detailDocumentState, IconChevronDownOutlineRegular, IconEllipsisOutlineRegular,
  IconPlusOutlineRegular, IconRefreshOutlineRegular, IconSearchOutlineRegular, IconSkillOutlineRegular,
  IconWarningOutlineRegular, Input, Menu, Switch, Tag, useDetailDocumentLabels,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import type { UiWorkspace } from '@deepseek-ai/dsh-client-ui-workspace/client'
import {
  sameSkillPath, skillPathTitle, type ManagedSkillScope,
} from './managed-skills-scope.ts'
import css from './ManagedExtensions.module.css'

interface Skill {
  readonly name: string
  readonly description: string
  readonly source: string
  readonly path?: string
  readonly root?: string
  readonly disabled?: boolean
  readonly content?: string
}
type Props = PropsLocale<'plugins.managedSkills'> & PropsRuntime<'plugins.tab'> & InjectFace<{
  projectPath: string | null
  caseSensitivePaths: boolean
  start: (prompt: string, workspaceId: Parameters<UiWorkspace['startSession']>[0]) => void
  openSkillFile: ((path: string, reveal: boolean) => Promise<void>) | undefined
}>
type ErrorKey = 'failed' | 'openFailed' | 'copyFailed' | 'detailFailed'
type CreateTarget = 'personal' | 'workspace'

/** Project-Skill count the Host reports for one Workspace. */
interface WorkspaceCount {
  readonly path: string
  readonly title: string
  readonly projectSkills: number
  readonly unreadable?: true
}

/** Scope the page opens on before the user picks a Workspace. */
const GLOBAL_SCOPE: ManagedSkillScope = { kind: 'global' }

/**
 * Display the real Skill catalog; route creation and use through DSH's session UI.
 * @param props Bound project, Workspaces, localized strings, and carrier navigation.
 * @returns The Skill catalog and the selected skill's page.
 */
export function ManagedSkillsTab({ t, start, projectPath, caseSensitivePaths, openSkillFile, useWorkspaces }: Props) {
  const workspaces = useWorkspaces(snapshot => snapshot.items)
  const [chosen, setChosen] = useState<ManagedSkillScope>()
  const [counts, setCounts] = useState<Record<string, number | 'failed'>>()
  const [query, setQuery] = useState('')
  const [skills, setSkills] = useState<readonly Skill[]>()
  const [listFailed, setListFailed] = useState(false)
  const [selected, setSelected] = useState<Skill>()
  const [detail, setDetail] = useState<Skill>()
  const [detailFailed, setDetailFailed] = useState(false)
  const [actionError, setActionError] = useState<ErrorKey>()
  const [copied, setCopied] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [policyBusy, setPolicyBusy] = useState<string>()
  const [policyError, setPolicyError] = useState(false)
  const [menu, setMenu] = useState(false)
  const [scopeMenu, setScopeMenu] = useState(false)
  const [createMenu, setCreateMenu] = useState(false)
  const detailRequest = useRef<AbortController | undefined>(undefined)
  const active = chosen ?? GLOBAL_SCOPE
  const cwd = active.kind === 'workspace' ? active.path : ''
  const projectName = active.kind === 'workspace' ? active.title : t('project')
  const labels = useDetailDocumentLabels({
    title: t('instructions'), loading: t('loadingDetail'), retry: t('retry'), copy: t('copy'), copied: t('copied'),
    codeBlock: t('codeBlock'), wrap: t('wrap'), unwrap: t('unwrap'), footnotes: t('footnotes'),
  })

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({ scope: 'workspaces', ...(refresh > 0 ? { refresh: '1' } : {}) })
    setCounts(undefined)
    void fetch('api/vscode.skills?' + params, { signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error('skill-counts')
      const result = await response.json() as { workspaces: readonly WorkspaceCount[] }
      if (controller.signal.aborted) return
      setCounts(Object.fromEntries(result.workspaces.map(item => [
        item.path,
        item.unreadable === true ? 'failed' as const : item.projectSkills,
      ])))
    }).catch(() => { if (!controller.signal.aborted) setCounts({}) })
    return () => { controller.abort() }
  }, [refresh])

  useEffect(() => {
    const controller = new AbortController()
    const url = 'api/vscode.skills?' + new URLSearchParams({
      cwd, scope: active.kind === 'global' ? 'global' : 'project', ...(refresh > 0 ? { refresh: '1' } : {}),
    })
    setListFailed(false)
    void fetch(url, { signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error('skill-catalog')
      const items = await response.json() as Skill[]
      if (!controller.signal.aborted) setSkills(items.filter(skill => skill.source.startsWith('project-') === (active.kind === 'workspace')))
    }).catch(() => { if (!controller.signal.aborted) setListFailed(true) })
    return () => { controller.abort(); detailRequest.current?.abort() }
  }, [cwd, active.kind, refresh])

  const open = (skill: Skill) => {
    detailRequest.current?.abort()
    const controller = new AbortController()
    detailRequest.current = controller
    setSelected(skill)
    setDetail(undefined)
    setDetailFailed(false)
    setActionError(undefined)
    setCopied(false)
    void fetch('api/vscode.skills?' + new URLSearchParams({ cwd, scope: active.kind === 'global' ? 'global' : 'project', name: skill.name }), { signal: controller.signal })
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
  /** Ask the Host to hide or restore one Skill; the change reaches the next model step without a restart. */
  const toggle = (skill: Skill, enabled: boolean): void => {
    if (skill.root === undefined) return
    setPolicyBusy(skill.name)
    setPolicyError(false)
    void fetch('api/vscode.skills.policy', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ root: skill.root, name: skill.name, disabled: !enabled }),
    }).then(async response => {
      if (!response.ok) throw new Error('skill-policy')
      setSkills(previous => previous?.map(item => item.name === skill.name ? { ...item, disabled: !enabled } : item))
    }).catch(() => { setPolicyError(true) }).finally(() => { setPolicyBusy(undefined) })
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
  const changeScope = (next: ManagedSkillScope) => {
    const unchanged = next.kind === 'global'
      ? active.kind === 'global'
      : active.kind === 'workspace' && sameSkillPath(next.path, active.path, caseSensitivePaths)
    if (unchanged) return
    close()
    setSkills(undefined)
    setChosen(next)
  }
  const reload = () => {
    setListFailed(false)
    setSkills(undefined)
    setRefresh(count => count + 1)
  }
  const workspaceId = active.kind === 'workspace'
    ? workspaces.find(item => sameSkillPath(item.path, active.path, caseSensitivePaths))?.workspaceId
    : undefined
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
  const countOf = (path: string): number | 'failed' | undefined => counts?.[path]
  // Empty Workspaces stay out of the menu: counts load on mount, so a Workspace
  // appears as soon as its first project Skill does. The active scope stays
  // listed so its row can show the empty state that explains the directories.
  const visibleScope = (scope: ManagedSkillScope): boolean => {
    if (scope.kind === 'global') return true
    if (active.kind === 'workspace' && sameSkillPath(scope.path, active.path, caseSensitivePaths)) return true
    const count = countOf(scope.path)
    return count === undefined || count === 'failed' || count > 0
  }
  const allScopes: readonly ManagedSkillScope[] = [
    { kind: 'global' },
    ...workspaces.map(item => ({ kind: 'workspace' as const, path: item.path, title: item.title })),
    ...projectPath === null || workspaces.some(item => sameSkillPath(item.path, projectPath, caseSensitivePaths))
      ? []
      : [{ kind: 'workspace' as const, path: projectPath, title: skillPathTitle(projectPath) }],
  ]
  const scopeTargets = allScopes.filter(visibleScope)
  const scopeLabel = (scope: ManagedSkillScope): string => {
    if (scope.kind === 'global') return t('global')
    const count = countOf(scope.path)
    const shown = count === undefined ? '' : count === 'failed' ? ' · —' : ` · ${String(count)}`
    return scope.title + shown
  }
  const scopeControl = (
    <Menu open={scopeMenu} onClose={() => { setScopeMenu(false) }} portal autoFocus
      selectedId={active.kind === 'global' ? 'global' : 'workspace:' + active.path}
      items={scopeTargets.map(scope => ({
        id: scope.kind === 'global' ? 'global' : 'workspace:' + scope.path,
        label: scope.kind === 'global' ? t('global') : scopeLabel(scope),
      }))}
      onSelect={id => {
        setScopeMenu(false)
        const next = scopeTargets.find(scope => (scope.kind === 'global' ? 'global' : 'workspace:' + scope.path) === id)
        if (next !== undefined) changeScope(next)
      }}
      anchor={(
        <Button variant="ghost" size="sm" className={css.scopeButton} aria-haspopup="menu" aria-expanded={scopeMenu}
          aria-label={t('workspace')} onClick={() => { setCreateMenu(false); setScopeMenu(!scopeMenu) }}>
          {active.kind === 'global' ? t('global') : active.title}
          <IconChevronDownOutlineRegular size={12} aria-hidden="true" />
        </Button>
      )} />
  )
  const createPrompt = (target: CreateTarget): string => target === 'personal'
    ? '/skill-creator Create this skill in the personal skill directory (~/.dsh/skills), writing ~/.dsh/skills/<skill-name>/SKILL.md.'
    : `/skill-creator Create this skill in ${cwd}/.dsh/skills, writing ${cwd}/.dsh/skills/<skill-name>/SKILL.md.`
  const create = (target: CreateTarget): void => { start(createPrompt(target), target === 'workspace' ? workspaceId : undefined) }
  const createDefault = (): void => { create(active.kind === 'workspace' && workspaceId !== undefined ? 'workspace' : 'personal') }
  const createButton = (
    <Menu open={createMenu} onClose={() => { setCreateMenu(false) }} portal autoFocus
      items={[
        { id: 'personal', label: t('createPersonal') },
        ...workspaceId === undefined ? [] : [{ id: 'workspace', label: t('createWorkspace') }],
      ]}
      onSelect={id => { setCreateMenu(false); create(id as CreateTarget) }}
      anchor={(
        <Button variant="primary" size="sm" className={css.toolbarButton} icon={<IconPlusOutlineRegular size={13} />}
          aria-haspopup="menu" aria-expanded={createMenu} onClick={() => { setScopeMenu(false); setCreateMenu(!createMenu) }}>
          {t('create')}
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
            <Button variant="primary" size="sm"
              disabled={topic.disabled === true || (active.kind === 'workspace' && workspaceId === undefined)}
              onClick={() => { start('/' + topic.name + ' ', workspaceId) }}>{t('use')}</Button>
          </div>
        </div>
        <div className={css.detailMain}>
          <div className={css.detailTitleRow}>
            <h2 className={css.detailTitle}>{topic.name}</h2>
            {topic.disabled === true ? <Tag tone="neutral">{t('disabled')}</Tag> : null}
            {active.kind === 'global' ? <Tag tone="neutral">{sourceTag(topic.source)}</Tag> : null}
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
              <div><dt>{t('scope')}</dt><dd>{active.kind === 'global' ? t('global') : projectName}</dd></div>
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
        {createButton}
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
    {policyError
      ? <p className={css.error} role="alert">{t('policyFailed')}</p>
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
                  <button type="button" className={css.cardOpen} disabled={skill.disabled === true}
                    onClick={() => { open(skill) }}>{skill.name}</button>
                  {skill.disabled === true ? <Tag tone="neutral">{t('disabled')}</Tag> : null}
                  {active.kind === 'global' ? <Tag tone="neutral">{sourceTag(skill.source)}</Tag> : null}
                </div>
                <span className={css.description}>{skill.description}</span>
              </div>
              <div className={css.cardEnd}>
                <Switch checked={skill.disabled !== true} disabled={policyBusy === skill.name}
                  label={t(skill.disabled === true ? 'enable' : 'disable')}
                  onChange={next => { toggle(skill, next) }} />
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
              <p className={css.emptyTitle}>{t(active.kind === 'workspace' ? 'emptyProject' : 'emptyGlobal')}</p>
              <p className={css.emptyText}>{t(active.kind === 'workspace' ? 'emptyProjectHint' : 'emptyGlobalHint')}</p>
              <Button variant="primary" size="sm" onClick={createDefault}>{t('create')}</Button>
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

