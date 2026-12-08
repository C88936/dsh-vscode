# Skills and MCP pages in the Plugins panel

The Skills and MCP tabs are sub-pages of the Plugins page, not separate settings screens. Both follow the Plugins page's own anatomy so a user who moves between Installed, Skills, and MCP sees one surface: the same card list, the same crumb-led detail page, the same section and fact rhythm, and the same 32px toolbar controls. This page is the checklist of those sub-pages; adding a tab that only styles its list leaves its detail, form, and dialog states visually foreign.

## Host page anatomy

The Plugins page owns the page title, the description, the segmented tab bar, the scroller, and the 960px content column. A tab contributes only its own content inside the tab panel, 24px below the tab bar.

| Host element | Rule the tab inherits |
|---|---|
| Page column | 960px maximum, page inset `clamp(24px, 4vw, 48px)`, 32px gap between the bar and the panel |
| Tab bar | `SegmentedTabs` at 34px; the tab never repeats the page title or adds page padding |
| Toolbar | 32px controls, 8px gaps, search on the leading edge, primary action on the trailing edge |
| Detail page | Crumb row, 48px icon with page actions, title block below, sections separated by 32px |
| Cards | 48px icon frame, 14px title, 13px one-line description, 12px meta line, 8px hover bleed |
| Dialogs | Shared `Modal`; 20px body gap, footer cancel plus one primary action |
| Facts | Label at the start, value at the end, 44px minimum row, hairline `border-l2` |
| Responsive | Search and actions stack at 560px; the tab must hold 390px without clipped actions |
| Themes | Tokens only; no literal colors, both light and dark inspected |

## Skills sub-pages

| Sub-page | How it is reached | Content | States to keep |
|---|---|---|---|
| Skill list | Skills tab | Scope menu (Global plus every Workspace with its project-Skill count), search, Refresh, New skill, skill cards with an enable switch | loading counts, loading skeleton, catalog failure with Retry, empty global catalog, empty Workspace catalog, search miss, unreadable Workspace, disabled rows and a policy write failure |
| Skill detail | Card title | Crumb back, Use in a conversation, More menu (open file, reveal, copy Markdown), title with scope tag, description, Instructions document, Source facts | document loading, document failure with Retry, copied note, copy/open failure |
| Create skill | New skill menu, or the empty catalog action | Chooses the personal skill directory or the active Workspace's `.dsh/skills`, then opens a fresh session with `/skill-creator`; no extra page | the workspace entry is absent without a registered Workspace |
| Use in conversation | Detail primary action | Opens a fresh session with the skill's slash command | disabled in the same case as creation |

The scope menu lists the global catalog and the Workspaces that have project Skills, each with its count; an empty Workspace stays out of the menu until its first project Skill appears, and the active scope keeps its row so its empty state can explain the directories. The page opens on the global catalog. Each row carries an enable switch: turning it off hides that Skill from the model catalog, the `/` menu and named loads on the next step, and turning it back on restores it, with no Host restart or window reload. The disabled list is keyed by the Skill's discovery root, so a project Skill is disabled for that project only. The project Skill tag is omitted while a Workspace scope is selected because every row in that list is a project Skill; the Source facts row still names it. A Workspace that cannot be read shows a dash instead of a count and does not block the others.

## MCP sub-pages

| Sub-page | How it is reached | Content | States to keep |
|---|---|---|---|
| Server list | MCP tab | Search, Import JSON split button with the add menu, server cards | loading skeleton, offline notice, empty list with the first add action, search miss with clear |
| Add menu | Split button arrow | Select a local EXE, local command (STDIO), Streamable HTTP | menu closes into the matching editor, EXE picker failure notice |
| Import JSON dialog | Split button primary | Drop zone and file picker, paste field, invalid and duplicate errors, preview of servers to import, footer Import disabled | empty text, invalid JSON, duplicate name, ready preview, read failure |
| Add server page | Add menu | Crumb, Cancel and Save, name field, transport control, transport fields, advanced fields, new-server note | invalid name or fields with Save disabled and an inline notice |
| Server detail | Card title | Crumb, probe, edit, remove, enable switch, title with transport and plugin tags, endpoint description, state line, Connection facts, Tools section, Source fact | idle hint, probing, probe failure with Retry, tool list, tool search miss, truncated list, disabled-server note, plugin-provided server, read-only configuration |
| Edit configuration | Detail edit | Same editor as Add with the transport locked and the name read-only | unchanged form closes without a write |
| Remove confirmation | Detail remove | Server name in the dialog, transport and endpoint facts, removal hint, cancel and destructive remove | busy write keeps the row and disables the actions |

Plugin-provided servers have no profile entry: they show the plugin tag, no switch, and no Edit or Remove, while the detail page still opens from live status.

## Shared geometry

Card rows bleed 8px past the content axis for hover and press fills and keep text on the page axis. The icon frame is 48px with a 16px radius; the title is 14px/20px at 500; the description is 13px/18px at tertiary and clamps to one line; the meta line is 12px/18px with a state dot. Toolbars use the 32px Plugins-page control height.

Detail pages use the package-page hierarchy: the crumb row, the icon and actions row, a 20px title, a 14px description, then sections. Sections separate by 32px, their title is 14px/20px at 500, and their content gap is 12px. Facts keep the 44px ruled-row layout from the package and market pages. Forms cap their field column at 640px so inputs do not stretch across the page.

## Source owners

- `packages/client/ui-agent-preset/src/client/ManagedSkillsTab.tsx`
- `packages/client/ui-agent-preset/src/client/ManagedMcpTab.tsx`
- `packages/client/ui-agent-preset/src/client/ManagedExtensions.module.css`
- `packages/client/ui-agent-preset/src/client/locales/managed-skills.ts`
- `packages/client/ui-agent-preset/src/client/locales/managed-mcp.ts`
- `packages/client/ui-agent-preset/src/client/managed-mcp.ts` (settings writes, live status, import parsing)

The review harness renders these components with mock carrier data: `.tmp/dsh-skill-mcp-redesign/harness/preview.html`.

## Deferred behavior

The pages carry the existing catalog, Settings, and MCP-manager calls, but several product behaviors remain open and are not implied by the layout: live MCP authorization flow prompts, editing a plugin-provided server, bulk enable or disable, and skill deletion. The VS Code carrier still owns the EXE picker, the skill file actions, and session navigation.
