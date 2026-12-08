const en = {
  global: 'Global', clear: 'Clear search', close: 'Close details', more: 'More actions',
  reveal: 'Show in file explorer', copyMarkdown: 'Copy Markdown', copyFailed: 'Could not copy Markdown.',
  copy: 'Copy', copied: 'Copied', footnotes: 'Footnotes',
  tab: 'Skills', create: 'New skill', search: 'Search skills', workspace: 'Workspace', all: 'All', project: 'Project',
  personal: 'Personal', system: 'System', refresh: 'Refresh', loading: 'Loading skills…', empty: 'No skills match this view.',
  failed: 'Could not read skills. Refresh to try again.', back: 'Back to skills', use: 'Use in a conversation',
  open: 'Open skill file', openFailed: 'Could not open the skill file.',
  intro: 'View discovered skills or open a new conversation with Skill Creator selected.',
  instructions: 'Instructions', scope: 'Scope', source: 'Source', location: 'Location',
  loadingDetail: 'Loading skill…', detailFailed: 'Could not read this skill.',
  retry: 'Retry', codeBlock: 'Code', wrap: 'Wrap', unwrap: 'Unwrap',
  noMatch: 'No skills match this search.', clearSearch: 'Clear search',
  emptyGlobal: 'No skills installed', emptyGlobalHint: 'Add skills to your global skill directories, or create one with Skill Creator.',
  emptyProject: 'No skills in this workspace', emptyProjectHint: 'Skills are read from this workspace\'s .dsh, .agents, .roo, .claude, and .cursor skills directories.',
  createPersonal: 'Create a personal skill', createWorkspace: 'Create a workspace skill',
  enable: 'Enable skill', disable: 'Disable skill', disabled: 'Disabled',
  policyFailed: 'Could not change this skill. Try again.',
} as const
const zh: Record<keyof typeof en, string> = {
  global: '全局', clear: '清空搜索', close: '关闭详情', more: '更多操作',
  reveal: '在文件资源管理器中显示', copyMarkdown: '复制 Markdown', copyFailed: '无法复制 Markdown。',
  copy: '复制', copied: '已复制', footnotes: '脚注',
  tab: '技能', create: '新建技能', search: '搜索技能', workspace: '工作区', all: '全部', project: '项目',
  personal: '个人', system: '系统', refresh: '刷新', loading: '正在读取技能…', empty: '没有匹配的技能。',
  failed: '无法读取技能，请刷新后重试。', back: '返回技能', use: '在对话中使用',
  open: '打开技能文件', openFailed: '无法打开技能文件。',
  intro: '查看 DSH 发现的技能，或打开预选了技能创建器的新对话。',
  instructions: '使用说明', scope: '范围', source: '来源', location: '位置',
  loadingDetail: '正在读取技能…', detailFailed: '无法读取此技能。',
  retry: '重试', codeBlock: '代码', wrap: '换行', unwrap: '不换行',
  noMatch: '没有匹配此搜索的技能。', clearSearch: '清空搜索',
  emptyGlobal: '还没有安装技能', emptyGlobalHint: '将技能放入全局技能目录，或使用技能创建器新建一个。',
  emptyProject: '此工作区还没有技能', emptyProjectHint: '技能从本工作区的 .dsh、.agents、.roo、.claude、.cursor 技能目录读取。',
  createPersonal: '创建个人技能', createWorkspace: '创建到当前工作区',
  enable: '启用技能', disable: '停用技能', disabled: '已停用',
  policyFailed: '无法切换此技能，请重试。',
}
/** Dictionaries owned by the Skills tab. */
export const managedSkillDictionaries = { en, zh }
/** Keys owned by the Skills tab. */
export type ManagedSkillKey = keyof typeof en
declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap { 'plugins.managedSkills': ManagedSkillKey }
}
