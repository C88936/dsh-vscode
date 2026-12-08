# Fork 与上游 DSH 差异报告

English summary: this document records how this repository diverges from upstream DeepSeek Harness, how the shipped VSIX compares with the installed desktop build (`dsh.exe`), and the rules for merging the next upstream release.

## 2026-12-07：Skills 按工作区浏览、创建位置与 Roo Code 兼容

- `packages/skill/skill-filesystem`：新增 `Config.projectSkillDirs`，默认 `.dsh/skills`、`.agents/skills`、`.roo/skills`、`.claude/skills`、`.cursor/skills`；前两项保留历史 `project-dsh`/`project-agents` 来源与 rank，其余目录派生 `project-<目录>` 来源，绝对路径在构造时拒绝。结果是 Roo Code、Zoo Code、Claude Code 与 Cursor 的项目技能无需配置即可加载；个人目录与 `.roo/skills-<mode>` 仍不在默认根。与上游合并时这是 `Config` 与默认根的行为差异。
- `apps/vscode/src/host/managed-extensions.ts`：`GET /api/vscode.skills?scope=workspaces` 一次返回每个已登记工作区（工作区注册表）与绑定目录的项目技能数，上限 64 个目录、并发 4；单个目录失败标记 `unreadable` 并记录日志，不影响其他目录。
- `packages/client/ui-agent-preset`：Skills 页作用域菜单改为全局 + 有项目技能的工作区（带数量，空工作区不列出，当前作用域保留一行以展示空状态），默认全局；新建技能可选个人目录或当前工作区 `.dsh/skills`，并通过 `/skill-creator` 传入目标路径；系统（随包）标签仍不可由界面选择。MCP 页签不变。
- 上游 `packages/skill/skill` 未改；`{ skills, skipped, roots }` 形态的目录快照在 HEAD 中并不存在（见 2026-12-02 条），本次仍以数组目录为基础。

## 2026-12-08：按技能位置启停（无需重启）

- `packages/skill/skill`：新增运行时禁用策略。`SkillSummary` 增加 `root`（发现根目录）与 `disabled`（仅在包含停用项读取时置位），`SkillViewOptions` 增加 `includeDisabled`；注册表新增 `setDisabled(keys)` 与 `disabledKeys()`，在 `list()`/`get()` 过滤停用项，变更递增目录修订号使缓存失效并广播 `skills/change`。按技能所在根目录 + 名称定位，因此项目技能只在该项目停用。与上游合并时这是公开 API 与摘要字段的差异。
- `packages/skill/skill-filesystem`：候选项与加载结果携带 `root`（发现根目录），供上述策略定位。
- `apps/vscode/src/host/skill-policy.ts` + `boot.ts` + `managed-extensions.ts`：禁用列表持久化在 `<DSH_HOME>/skills-disabled.json`（兼容旧版纯名称数组，非法条目跳过并记录），启动时应用到应用层与所有者层两个目录；新增 `GET/POST /api/vscode.skills.policy`，切换后立即调用 `setDisabled`，**不需要重启 Host**。列表接口改为包含停用项的读取，返回 `disabled` 标记。
- `packages/client/ui-agent-preset`：技能卡片新增启停开关与“已停用”标签；停用行不能打开详情或“在对话中使用”；写入失败显示提示。计数仍包含停用项，避免整个工作区从菜单消失后无法恢复。

## 2026-12-02：技能目录诊断与显式刷新（已登记的分叉改动）

- `packages/skill/skill`：`SkillCatalogSnapshot` 增加 `skipped`/`roots`，`SkillProviderObservation` 可选上报二者；新增公开 `SkillRegistry.invalidate()`，供 VS Code 技能页的显式刷新使用。上游合并时这是冲突点，若上游采纳同一契约则删除本地实现。
- `packages/skill/skill-filesystem`：被拒绝的技能文件按原因上报（UTF-8 BOM、frontmatter、kebab-case 名称、invocation），同时上报扫描根；缺少 `SKILL.md` 的目录保持静默。
- `apps/vscode/src/host/managed-extensions.ts` 与 `packages/client/ui-agent-preset` 的 Skills 页消费 `snapshot()`：列表返回 `{ skills, skipped, roots }`，`refresh=1` 时调用 `invalidate()` 强制重扫，空状态展示被忽略文件与扫描根。这是本 fork 的受管页签，不改变上游 DSH Web 的行为。
- `packages/fs/tool-fs-search`：rg 在过滤后零候选文件时打印 "No files were searched" 并以 exit 2 退出，现在按空结果处理，不再报 `SEARCH_FAILED`。
- `packages/extensions/tool-cordis`：`Service.listService` 遇到未知服务名时在错误里追加 `available: ...` 可用键列表；生成器模板未改，client 侧目录仍是旧文案，重生成时再统一。
- `apps/vscode/src/host/skill-policy.ts` + `boot.ts`：VS Code 独有的按用户技能禁用列表。启动时把 `<DSH_HOME>/skills-disabled.json` 合并进每个 agent preset 的 `tool-skill.excludedSkills`（与 overlay 已有的 `official-plugins`/`personalized-pages` 取并集），`api/vscode.skills.policy` 提供 GET/POST；切换需要重启 Host。只有 VS Code 组合使用，不影响上游 Web/CLI 的默认行为。
- `packages/client/ui-agent-preset` 的 Skills 页新增每行启用开关，写入上面的策略并在改动后提示重启。
- 已知缺口：`scripts/gen-cordis-api` 在本树上因 3 个预先存在的未分类类型（`BundlePendingRestart`、`WorkspaceFileDiffOptions`）无法运行，生成目录里 `SkillCatalogSnapshot` 的声明仍是旧版；分类并重生成是下一次维护切片，合并上游前必须处理。

## 复核现状（2026-12-01 23:50）

§一 与 §八 的数字是 12:56 的快照；此后 `5e7a687aec` 等工作已提交，当前状态如下。

- HEAD `e9ecb039de`，`up-0.2.3..HEAD` 39 个提交，工作区干净。R6 所述的 208 个未提交文件已随 `5e7a687aec` 入库。
- 相对 `up-0.2.3`：555 个文件 `+65,519/−542`（不含 `.tooling`、`pnpm-lock.yaml`、`dist/`）。
- `packages/**` 共 248 条路径（149 修改、96 新增、2 删除、1 模式位）。按 alpha.3 分类：上游未动 57、上游也改（下次合并冲突）87、上游已移走 8、分叉独有 96。
- §4.4 未列出的改造：恢复上游已删除的 `ui-settings-plugins` 与 `ui-settings-plugin-inventory`（45 个文件，挂成 Settings → 内置插件）、`ui-agent-preset` 的受管 Skills/MCP 页签、已提交的 `packages/guard/shell-guard` 与 `packages/fs/tool-fs-encoded-source`。
- 除 R7 自身举例的那一行，当前 `docs/vscode` 没有乱码段落。
- 模式位变化是 10 个 `120000 → 100644` 与 10 个 `100755 → 100644`（本机 `core.symlinks=false`），不是 §4.6 写的"若干"。
- 逐项审计、合并风险与处理建议见 [READINESS_HANDOFF.md](READINESS_HANDOFF.md) 最新一节。

## 一、结论

- 本仓库是 DSH 的 fork。对外产品是"在 VS Code 里跑的 DSH"：新增 `apps/vscode` 产品层、内网插件与工具闭包、内网模型路由与若干界面适配；上游 CLI、Desktop、Web 形态仍留在树里，但本产品不使用。
- 上游基线有两级：fork 快照基于 0.2.2-alpha.2；当前树已合并上游 0.2.3-alpha.2，所以现在的上游参照是 0.2.3-alpha.2。
- 已安装的 `dsh.exe` 内置 DSH 运行时 0.2.2-rc.5（不是 0.2.3），而 0.2.2-rc.5 在 0.2.3-alpha.2 的祖先链上：我们的树包含 `dsh.exe` 的全部代码，另加 0.2.3-alpha.2 的上游改动和我们的改动。拿 `dsh.exe` 的行为直接对比当前源码时会先撞上"版本差一代"，必须先扣掉上游 0.2.3 的变化。
- 相对当前上游基线，已提交的差异是 423 个文件、+292,513/−336 行；这个数字被 40 个被跟踪的工具链二进制（`.tooling/`，252 MB）和锁文件撑大。扣掉这些与构建产物后是 367 个文件、+51,084/−300 行，其中 `apps/vscode` 源码 31,562 行、`docs/vscode` 9,974 行、`packages/**` 9,260 行。
- 对上游 `packages/**` 的改造只涉及 100 个文件；有语义的集中在 8 处（见 4.4）。这 8 处是以后每次合并上游的真正成本。
- 12:52 重建的 VSIX 已包含两项新改动：encoded-source 预设层把压缩 headroom 下调到 32,768（Standard/PTC/Cordis，Minimal 保持上游 65,536），以及 Codex 风格的外观令牌（字体、调色板、侧栏行高）。
- 工作区还有 208 个文件的未提交改动（+7,486/−790）和 46 个未跟踪文件（含整个 `packages/guard/shell-guard` 包与本报告）。这部分没有提交记录，只在打包时按磁盘内容进入 VSIX，是全仓库风险最高的一块。

## 二、版本坐标

| 对象 | 标识 | 证据 |
|---|---|---|
| 本仓库 HEAD | `ad1428bf58`，2026-11-24 20:54 +08:00 | `git log -1` |
| fork 快照 | `d8e0e5d351`，树 = 上游 0.2.2-alpha.2 + fork 工作 | squash 提交；更早的开发历史不在本仓库 |
| 上游 0.2.2-alpha.2 | `f3803c9697`（tag `up-0.2.2`） | `git show -s up-0.2.2` |
| 上游 0.2.2-rc.5 | `9bf478edde`，2026-11-18 | `git show -s 9bf478edde`；`dsh.exe` 内置 `@deepseek-ai/dsh-desktop-runtime` 0.2.2-rc.5 |
| 上游 0.2.3-alpha.2 | `4b399c39a6`（tag `up-0.2.3`），2026-11-22 | 合并提交 `6eb1d80647` |
| 已安装 `dsh.exe` | Electron 44.7.0；runtime node 24.21.0、pnpm 11.28.5；DSH 0.2.2-rc.5；336 个运行时依赖 | `resources/runtime/versions.json`；`resources/app.asar` 内 `dsh/package.json` |
| 当前 VSIX | 扩展 0.2.3-alpha.2；内置 node v24.19.0；309,275,853 B；SHA-256 `1e0c03ae9c38e3639658ff8b3e119c8698c7cda4c06e52ddd7591f048d61b538`；2026-12-01 12:52 重建 | `apps/vscode/dsh-vscode.vsix`、`apps/vscode/release.json` |
| `dist/` 旧产物 | `dsh-vscode-0.2.3-alpha.2.vsix` `090aa0c7…`；`…-company.vsix` `7fb1e717…`，均为 2026-11-24 构建 | `dist/SHA256SUMS.txt`，与实际文件一致 |

版本关系：`up-0.2.2` → `9bf478edde`（0.2.2-rc.5）→ `4b399c39a6`（0.2.3-alpha.2）三段都是祖先后代关系（`git merge-base --is-ancestor` 验证）。因此合并 0.2.3-alpha.2 时已经顺带拿到 0.2.2-rc.5 的全部内容，包括 Windows 子进程、沙箱 ACL、插件管理器的后续修复。

## 三、开发历史

| 时间 | 提交 | 事件 |
|---|---|---|
| 2026-11-18 | `9bf478edde` | 上游发布 0.2.2-rc.5，即 `dsh.exe` 的运行时版本 |
| 2026-11-22 | `4b399c39a6` | 上游发布 0.2.3-alpha.2 |
| 2026-11-23 | `d8e0e5d351` | fork 快照：0.2.2-alpha.2 + `apps/vscode` + 部署闭包 + `docs/vscode`。历史被 squash，快照前的开发过程只能从 `docs/vscode` 的记录里回溯 |
| 2026-11-23 | `6eb1d80647` | 合并上游 0.2.3-alpha.2；两个先行文档提交记录合并面与基线状态 |
| 2026-11-23 | `10696a9fa4` | 按 0.2.3 的 API 修编译（合并后的适配） |
| 2026-11-24 | `6cd9f458e3` | 换用 0.2.3 组合，删掉手写 MCP 层，改用官方 MCP 管理器 |
| 2026-11-24 | `6631b74f26` | 挂 `@lixiangzhong/dsh-memory` 跨会话记忆 |
| 2026-11-24 | `a0c38a863f` | 恢复"改动文件用 VS Code 原生 diff 打开" |
| 2026-11-24 | `bbbdf53432` 等 | 从干净检出构建 VSIX 的部署脚本、公开树导出规则 |
| 2026-11-24 | `ad1428bf58` | HEAD：记录会话、profile、运行时的存放位置 |
| 2026-12-01 | （未提交） | 外观令牌、压缩 headroom、预设层覆盖；VSIX 重建于 12:52；208 文件改动 + 46 个未跟踪文件 |

`git log up-0.2.3..HEAD` 共 33 个提交：约一半是文档与交接记录，其余为构建/运行时组合、客户端功能、部署脚本与修复。

## 四、差异清单

### 4.1 总览

| 区域 | 文件数 | 行数 | 性质 |
|---|---|---|---|
| `apps/vscode` | 181（src 50、tests 57、scripts 48、deploy 15、profile 3、配置 8） | +31,562（不含 deploy） | 新增产品层 |
| `docs/vscode` | 58 | +9,974 | 交接、验收、运行手册 |
| `packages/**` | 100（新增 32、修改 67、1 个符号链接模式位） | +9,260/−256 | 改造上游包 |
| `.tooling/` | 40 | 二进制，252 MB | 被跟踪的 node/pnpm 工具链 |
| 其余 | 44 | — | 仓库配置、快照、脚本、模式位 |

### 4.2 新增产品层 `apps/vscode`

扩展既不是远端 HTTP 客户端，也不是 sidecar：它在扩展宿主旁启动一个受管的 Node companion，把 DSH 应用跑在里面，webview 只走 stdio 上的 JSON 帧。

| 层 | 位置 | 职责 |
|---|---|---|
| 扩展入口 | `src/extension.ts` | 激活、命令、状态栏、密钥、更新检查、webview 容器 |
| 宿主适配 | `src/host/*`（35 个文件） | 启动与恢复 companion、共享宿主、启动目录、模型路由与选择、设置、诊断、Office 载荷、更新下载与安装、webview 缓存、工作区注册、原生 diff 与文件打开 |
| companion | `src/companion/*`（7 个文件） | 在独立 Node 里 `bootDsh`，装载 profile 补丁，服务 webview 桥（frame 协议、上传、活动上报、窗口请求） |
| 载体协议 | `src/shared/*` | host 协议、端点与锁、限额、模型状态/配置/动作 |
| provider | `src/provider/*` | 编辑器 provider 与终端 provider（把 DSH 的打开/终端请求接到 VS Code） |
| 视图 | `src/view/chat-view.ts`、`src/webview/main.ts` | webview 容器与页面引导 |
| 组合与部署 | `profile/vscode.patch.yml`、`deploy/`、`scripts/` | 关掉 HTTP 面、生成公司 provider 覆盖、装配运行时闭包、打 VSIX |
| 自带技能 | `profile/skills/*` | 随包分发的只读 Skill（MCP 安装、skill-creator） |

关键机制（细节见 [apps/vscode/README.md](../../apps/vscode/README.md)）：

- 传输走 DSH 自己的 transport seam：`window.__DSH_TRANSPORT__` 提供 `fetch`、`openStream`、`loadBundle`、`resolveAsset`、`openResource`、`openExternal`、`openDiff`、`restartHost`、`pickLocalBundlePath`、`ownsHost: true`；`window.__DSH_BOOT__` 提供启动图。
- 客户端 bundle 和包资源在启动时由 `ctx.clientModules.fetchBundle()` 物化到扩展存储目录，再作为 webview 资源加载，因此不需要 `/plugins` HTTP 路由。
- 一个 VS Code 全局存储下的多个窗口共用一个 Host 与 Workspace 注册表；`shared-host-process.ts` 与 `shared-bridge.ts` 负责复用与回收。

### 4.3 新增 `packages/**`

| 包 | 文件 | 作用 |
|---|---|---|
| `packages/fs/tool-fs-encoded-source` | 19（含 7 个测试） | GB18030 回退的 `read`/`grep`/`glob`，替换标准预设里的 `read` 与搜索工具，服务 VB6/C# 混合工程。注册相同的工具名，由预设层替换 |
| `packages/guard/shell-guard` | 未跟踪（12 个文件） | `ctx.tools.guard()` 级别的确定性 shell 守卫：拒绝批量删除、拒绝目标不在会话目录内或位于网络共享（含 X:/Y: 映射）的磁盘操作。已在 `vscode.patch.yml` 里挂载，但**尚未提交** |
| `@deepseek-ai/dsh-upstream-skills` | 上游包，运行时下载 | 随运行时下发的上游 Skill 库 |
| `@lixiangzhong/dsh-memory` | 外部 npm 包 0.2.0 | 跨会话 Markdown 记忆，写入用户级与工作区级记忆文件 |

### 4.4 改造上游 `packages/**`

2026-12-02 复核：下表写于工作区同步之前，已过时且不完整。当前的完整清单（170 个被改路径、78 个源码文件）与逐组质量评估见 [UPSTREAM_EDITS.md](UPSTREAM_EDITS.md)。

| 位置 | 改了什么 | 为什么 | 上游化建议 | 合并风险 |
|---|---|---|---|---|
| `boot/plugin-manager`（12 文件，+2,600 行：`local-bundle.ts`、`index.ts`、`types.ts`） | 本地 prepared bundle（`dsh-prepared-bundle/v1` 闭包记录、依赖 tarball、完整性校验、内容指纹）、`pendingRestartBundles`、`ChangeRecovery`、`localInstallPolicy: require-record` | 内网离线安装插件，不能访问 npm 源 | 通用能力，建议上游 | 高 |
| `boot/app-boot/src/index.ts`（+23） | `recompose` 在拿不到 boot 的 Context 映射时，从 Loader 树里找根 Include | VS Code 共享宿主用另一个 Context 写设置并触发 profile 重合成 | 建议上游 | 中 |
| `client/modules/src/index.ts`（+101）与中英 README | `packageAssetReferences()`、`packageOf()`：把包资源枚举交给非 HTTP 载体 | webview 载体自己写资源文件 | 建议上游 | 中 |
| `client/connection/src/client/index.ts`（+40） | `openResource`/`openExternal`/`openDiff` 三个载体钩子与请求类型 | 页面没有文档面时把打开动作交给宿主 | 建议上游 | 低 |
| `client/ui-chat/apply.ts`（+11） | 外链优先走载体 `openExternal` | webview 不能开新窗口 | 建议上游 | 低 |
| `client/ui-deliverables`（+79）与 `deliverables/workspace-changes`（+31，含公开类型 `WorkspaceFileDiffOptions`） | 原生 diff 需要整文件两侧文本：`diff(..., { full: true })` 返回 `beforeText`/`afterText` | VS Code 原生 diff 无法只用 hunk 拼出两侧 | 建议上游 | 中 |
| `client/ui-sidebar-right/native-open.ts`（+97）与 `index.ts`（+62） | 资源/差异交给载体，Sidebar 只保留导航面 | 同上 | 建议上游 | 中 |
| `client/ui-settings-models`（+250，含 locales、`provider-model.ts`） | 公司路由只读展示、每模型容量与输出预算、凭据引导开关 | 内网模型路由，模型清单可能只给 id | 部分可上游 | 中 |
| `client/ui-layout/columns.ts`（+16） | 侧栏默认 238、最小 224、折叠轨道 48；边缘列不超过画布 | VS Code 侧栏偏窄 | 通用改进，建议上游 | 低 |
| `client/ui-sidebar/SidebarRoot.module.css`（28 行） | 48px 折叠轨道、标题遮罩改成宽度、窄侧栏用容器查询隐藏键帽 | 同上 | 建议上游 | 中 |
| `client/ui-workspace/navigation.ts`（+15） | `startSession(..., { fresh: true })`：新建草稿而不复用空白会话 | 从 Skill 卡片发起新会话 | 建议上游 | 低 |
| `client/ui-agent-preset`（+134：`ManagedSkillsTab`） | 托管 Skills 页签 | 内网 Skill 管理 | 可上游 | 中 |
| `client/ui-plugin-manager`（+103：`local-bundle-path.ts`） | Plugins 页的本地目录选择与本地 bundle 行 | 配合本地安装 | 可上游 | 中 |
| `client/ui-primitives/src/markdown/render.tsx`（+35） | 会话相对路径的图片渲染 | VS Code 打开本地图片 | 建议上游 | 低 |
| `client/ui-theme/src/styles/base.css`（+56） | 外观令牌：Source Han Sans Heavy 的 `@font-face`、`--dsw-font`/`--dsw-font-mono`/`--dsw-font-family-brand` 绑定、`body[data-dsh-yahei-plus]` 描边、`body[data-dsh-codex-style]` 的浅色与暗色调色板、暗色下错误与 JSON 的红 | "Codex 风格"外观预设与暗色可读性 | 分叉产品样式，不建议上游 | 低 |
| `client/ui-workspace/src/client/rows/Rows.module.css`（+23/−5） | 侧栏行改用 `--dsh-preset-sidebar-*` 令牌；Codex 样式下 30px 行高、15px 标题；选中行悬停用选中色 | 同上 | 不建议上游 | 低 |
| `client/ui-primitives/src/markdown/MarkdownText.module.css`（+4/−1） | 段落间距改由 `--dsh-markdown-paragraph-gap` 控制；行内代码固定正文墨色 | 间距可配，错误面里的行内代码不再继承红色 | 可上游 | 低 |
| `client/ui-theme/src/client/index.ts`（+11） | `bootstrapPreference()` 采用 boot 脚本写入的主题偏好（回移上游 `d456f6c58b`） | 暗色首帧闪烁 | 已属上游方向 | 低 |
| `client/web/src/base.css`（+4） | `body { padding: 0 }` | VS Code webview 自带内边距，侧栏旁出现空白条 | 需评估对 Web 的影响 | 低 |
| `sandbox/sandbox-local`、`shell/pwsh-sandbox`、`subprocess/subprocess-local`（约 60 行） | `WINDOWS_JOB_DEBUG=1` 的分步诊断；Job runner 的 stderr 改为 pipe 并纳入失败消息 | Windows 上排沙箱/子进程失败 | 建议上游 | 低 |
| `experimental/liveshare/src/endpoint-classification.ts`（+2） | `pendingRestartBundles` 标为 owner-only | 配合 plugin-manager 新 API | 随主改动上游 | 低 |
| `apps/web/tests`（2 个 e2e）、`snapshots`（11 个期望文件） | 跟随我们的侧栏改动调整断言与期望输出 | 上游测试断言的是被我们改过的 DOM | 不要上游化 | 中 |

`packages/**` 里还有若干纯模式位、文档与测试的改动（`experimental/webworker-packer/bin.js` 可执行位、`scripts/*.sh` 可执行位等），不影响行为。

### 4.5 部署与打包

- `apps/vscode/deploy`：一个只有依赖声明的部署根（`@deepseek-ai/dsh-vscode-runtime`），被加入 `pnpm-workspace.yaml`，其闭包就是 VSIX 里的运行时；明确排除 CLI 启动器、语音输入与桌面/Web 应用面。
- `apps/vscode/deploy/encoded-source`：人工准备的离线闭包（`presets.patch.yml`、`cordis.base.patch.yml`、`pnpm-lock.yaml`、依赖 tarball、`dsh-prepared-bundle.json`），把 encoded-source、shell-guard 等挂进 Standard/PTC/Cordis 预设。
- 运行时装配：`scripts/prepare-standalone-runtime.mjs`、`runtime-layout.mjs`、`sync-deploy-closure.mjs` 把 node（v24.19.0）、pnpm、Office 载荷（Python 3.12）与运行时闭包摊到 `apps/vscode/runtime`，再由 `package-vsix.mjs` 打包。
- 公开版与内网版只差默认值（公司网关地址、模型名、上下文窗口），由 `dsh.llmBaseUrl` 等的默认值体现；内网版不入公开仓库。

`encoded-source` 的预设层不只换读写工具，还承载下面这些部署策略。两份产物由同一生成器产出但覆盖范围不同：`apps/vscode/deploy/encoded-source/presets.patch.yml` 覆盖 Standard 与 PTC，`apps/vscode/profile/encoded-source.patch.yml`（内网包实际挂载的那份）再加上 Cordis。

| 预设行 | 覆盖值 | 目的 |
|---|---|---|
| `compaction-basic`（deploy 层 Standard、PTC；profile 层再加 Cordis） | `headroomTokens: 32768`（上游默认 65,536） | 256K 窗口下自动压缩阈值从 180,224 提到 209,715（窗口 80%），摘要上限跟到 32,768；`preset-minimal` 保持上游值 |
| `tool-subagent-control` | `interrupt: false` | 子代理不被单次中断 |
| `tool-fs` | `applyPatch: false` | 预设里不暴露 `apply_patch` |
| `skill-filesystem` | `customSkillDirs` 指向 `@deepseek-ai/dsh-agent-preset` 包内 `skills` | 随预设分发技能 |
| `tool-cordis`、`tool-office` | 加入 Standard 与 PTC | 内网需要 Cordis 与 Office 工具 |
| PTC 的 `tool-plugin-manager` | `disabled` 改由 `!!js "!ctx.get('profileContext')"` 决定 | 有 profile 上下文时才注册插件管理工具 |

生成器 `prepare-presets-patch.mjs` 相应改成：保留 `tool-fs` 既有 `config` 的其他键只覆盖 `read`、注入压缩 headroom、接受预设 id 参数，并按 `\r?\n` 切分以兼容 CRLF。该层替换的是每个预设的整个 `config`，所以上游一旦改预设模板就必须重新生成，否则新增行会静默消失（见 R12）。

### 4.6 仓库与工具链

- `.gitignore`：新增 VS Code 产物（`apps/vscode/runtime/`、`.vsix-staging/`、`*.vsix`、`release.json`、`.tmp/`）与 encoded-source 的 `node_modules` 例外；末尾又忽略 `.tooling/`（但该目录已在历史里被跟踪，见 R5）。
- `tsconfig.base.json`/`tsconfig.host.json`：加入 `tool-fs-encoded-source` 的 path 与 project reference。
- `scripts/gen-tool-catalog.ts`：把 encoded-source 工具写进工具目录。
- `AGENTS.md`：新增"VS Code 交付工作每轮更新 READINESS_HANDOFF.md"的规则。
- `scripts/*.sh` 4 个文件的可执行位被去掉；`.agents/skills/record-browser-gif/scripts/encode_gif.py` 同样只有模式位变化。

### 4.7 测试与文档

- `apps/vscode/tests` 57 个文件覆盖启动、共享宿主、模型路由、更新、Office、webview 缓存、provider 等。
- 上游测试/快照有 13 个文件被改：多为侧栏 DOM 断言与期望输出跟随我们的界面改动，属于"必须一起改"的耦合。
- 文档：`docs/vscode` 58 个文件（交接、验收、部署、插件生态评审、更新 feed 等），`docs/upgrade-guide/v0.2.2-alpha.2/vscode-company-endpoint-key` 一条升级指南。

## 五、VSIX 与 `dsh.exe` 的对比

### 5.1 运行时依赖集合

两侧都是"依赖清单即运行时"：`dsh.exe` 的 `dsh/package.json` 有 336 个依赖，我们的运行时装配有 341 个。按包名比对：

只出现在 `dsh.exe` 一侧（13 个，多为 0.2.2 时代的桌面/Web/语音面）：

`dsh`（伞包）、`dsh-desktop-host`、`dsh-web-frontend`、`dsh-deepseek-chat-import`、`dsh-personalized-recommendations`、`dsh-tmux-context`、`dsh-tool-working-directory`、`node-addon-system`、`dsh-experimental-api-speech-to-text`、`dsh-experimental-client-ui-voice-input`、`dsh-experimental-speech-to-text`、`dsh-experimental-speech-to-text-sensevoice`、`dsh-experimental-voice-input-bundle`。

只出现在 VSIX 一侧（18 个）：

| 类别 | 包 |
|---|---|
| 在 `dsh.exe` 清单里没有、但 0.2.3-alpha.2 源码里存在的上游包（12 个） | `dsh-cli-account`、`dsh-client-remote-connection`、`dsh-client-ui-connector-account`、`dsh-client-ui-session-panel`、`dsh-client-ui-session-status`、`dsh-deepseek-auth`、`dsh-forge-gitlab`、`dsh-host-authentication-token`、`dsh-mcp-account`、`dsh-subagent-acp`、`dsh-tool-session-control`、`dsh-util-text-search` |
| 平台相关 | `dsh-cua-macos`、`dsh-cua-windows` |
| 我们自己的 | `dsh-shell-guard`、`dsh-tool-fs-encoded-source`、`@lixiangzhong/dsh-memory` |

结论：集合差异主要来自版本代差与组合取舍，只有 3 个包是真正新增的产品能力。

### 5.2 组合差异

`dsh.exe` 跑的是桌面组合：有 HTTP 前端、桌面宿主、语音输入与个性化推荐。我们的 `profile/vscode.patch.yml` 在 Web 组合上只关掉需要监听端口的行，保留其余应用行：

| 处理 | 行 |
|---|---|
| 关闭 | `webserver`、`web-runtime`、`hmr`、`client-hmr` |
| 关闭（Sidebar 内容面） | `ui-sidebar-documentpreview`、`ui-sidebar-files`、`ui-sidebar-terminal`、`ui-sidebar-browser`、`office-to-pdf` |
| 关闭（目录选择） | `directory-picker`，改为插入 `host-directory-picker-native` 与其客户端面 |
| 关闭（账号与会话日志上传） | `ui-settings-account`、`account-controller`、`ui-settings-session-log`、`session-log-deepseek` |
| 配置 | `system-prompt.personaPrefix`（Markdown 链接约定）、`ui-settings-general.welcomeNoticeVersion`、`ui-settings-models.credentialOnboarding: false`、`ui-plugin-manager.registryProbeEnabled: false`、`plugin-manager.detailNpmFileSources: []` 与 `localInstallPolicy: require-record` |
| 插入 | `dsh-memory`、`shell-guard`（含 `protectNetworkPaths`、`networkPathMode: no-delete`、`protectedDriveLetters: [X, Y]`） |

除 profile 补丁外，`encoded-source` 预设层还覆盖预设内部的 compaction headroom、子代理中断、`apply_patch` 与工具集合（见 4.5），这部分不在 `vscode.patch.yml` 里。

### 5.3 运行时与载荷

| 项 | `dsh.exe` | 我们的 VSIX |
|---|---|---|
| DSH 运行时 | 0.2.2-rc.5 | 0.2.3-alpha.2 |
| Node | 打包 24.21.0 | 打包 v24.19.0（`release.json` 记录） |
| pnpm | 11.28.5 | 随运行时装配（离线安装插件用） |
| 父进程 | Electron 44.7.0 | VS Code 扩展宿主 |
| 界面 | Electron 窗口 + HTTP 服务 | webview + stdio JSON 桥，无监听端口 |
| 附加载荷 | 无 | Office 载荷（Python 3.12.14）、离线依赖 tarball、自带 Skill |
| 体积 | Electron 安装目录（未测量） | VSIX 309,274,866 B |

## 六、下次合并上游的操作手册

2026-12-02：改动按 L/V/G/A/R/B 六类处置，顺序与台账见 [DIVERGENCE_POLICY.md](DIVERGENCE_POLICY.md)。

### 6.1 流程

1. 取上游 tag：`git fetch upstream --tags`，确认新 tag 对应的 `release(dsh)` 提交，并把 tag 命名成与现有一致的 `up-0.2.x` 风格。
2. 记录旧基线：`git diff --stat up-<旧> HEAD -- <我们的热点路径>`，不要只看总数。
3. 合并：`git merge up-<新>`；冲突先按"上游语义优先、我们只保留行为差异"处理，不做顺手重构。
4. 逐个复核 4.4 的 8 处源码改造与 4.5 的预设层覆盖，确认上游是否已经自己实现了同一能力；若已实现，删掉我们的版本，不要叠加。
5. 若上游改过预设模板，用 `prepare-presets-patch.mjs` 重新生成两份 `presets.patch.yml` 并 diff，确认只剩预期的工具与 headroom 差异（R12）。
6. 重跑第 6.4 节的验证；重新装配运行时、重打 VSIX，并把体积与 SHA-256 记进 `release.json` 和本文第 9 节。
7. 更新本文的版本坐标表、差异数字与"已随上游消失"的条目，再更新 [READINESS_HANDOFF.md](READINESS_HANDOFF.md)。

### 6.2 冲突热点

| 文件 | 冲突原因 | 处理原则 |
|---|---|---|
| `packages/boot/plugin-manager/**` | 我们 +2,600 行本地 bundle 能力 | 先看上游是否已有等价 API（`restartRequired`、`repair` 一类）；有就改用上游 |
| `packages/boot/app-boot/src/index.ts` | 改的是核心重合成路径 | 差异很小，优先接受上游，再把我们的兜底加回去 |
| `packages/client/modules/src/index.ts` | 资源路由与枚举 | 上游若引入"非 HTTP 载体"概念，整段换成上游 |
| `packages/client/ui-settings-models/**` | 公司路由、容量、输出预算 | 与上游模型设置页改动频繁冲突，改动尽量收敛到 overlay 生成器而不是改 UI 代码 |
| `packages/client/ui-sidebar/**` 与 `ui-layout/columns.ts` | 宽度与轨道数值 | 只调常量与 CSS，避免改结构 |
| `packages/deliverables/workspace-changes/**` | 公开类型 `WorkspaceFileDiffOptions` | 上游若有等价能力立即替换；否则保持最小 diff |
| `apps/vscode/deploy/encoded-source/presets.patch.yml` | 由生成器产出，替换整段预设 `config` | 每次合并后重新生成并 diff，不要手改 |
| `snapshots/**`、`apps/web/tests/**` | 期望输出与断言跟随我们的界面 | 只在上游行为确实改变时重录，禁止"为了让测试过"改期望 |
| `.gitignore`、`tsconfig.*.json` | 追加式改动 | 直接取并集 |

### 6.3 判断规则

- 通用能力（不依赖内网）优先上游化：放在 `packages/**` 的改动越少，合并越便宜。plugin-manager 的本地 bundle、workspace-changes 的整文件 diff、载体钩子都属于这一类。
- 部署策略放 profile/overlay，不要写进 `packages/**`：公司网关、模型默认值、网络共享保护、插件安装策略都应该在 `apps/vscode` 或 `deploy/encoded-source` 里。
- 与上游共有的文件只允许"行为差异"，不允许"风格差异"；注释重排、编码、空白这类差异必须清零，否则每次合并都产生假冲突。
- 期望输出与 e2e 断言只在产品行为有意偏离上游时修改，并在本文登记。

### 6.4 验证清单

| 目的 | 命令 |
|---|---|
| 类型与构建 | `pnpm run build:artifacts`，再 `pnpm run build:check` |
| 差异面复核 | `git diff --stat up-<新> HEAD -- packages/boot packages/client packages/deliverables packages/subprocess packages/sandbox packages/shell packages/fs` |
| 扩展自身 | `pnpm --filter @deepseek-ai/dsh-vscode test`（57 个 spec） |
| 被改造的上游包 | `pnpm exec vitest run packages/boot/plugin-manager packages/boot/app-boot packages/client/ui-settings-models packages/client/ui-sidebar-right packages/deliverables/workspace-changes packages/subprocess/subprocess-local` |
| 组合与装载 | `node apps/vscode/scripts/composition-smoke.ts`、`node apps/vscode/scripts/turn-smoke.ts` |
| 打包 | `node apps/vscode/scripts/bootstrap-vscode.mjs`，记录体积与 SHA-256 |
| 预设层 | `node apps/vscode/deploy/encoded-source/prepare-presets-patch.mjs <dsh-web-app 包目录> <输出> 后与仓库内两份 presets.patch.yml 对比 |

## 七、已知问题与风险

| 编号 | 问题 | 影响 | 建议 |
|---|---|---|---|
| R1 | `dsh.exe` 是 0.2.2-rc.5，我们是 0.2.3-alpha.2 | 直接对着 `dsh.exe` 复现问题会把上游两代改动算到我们头上 | 比较前先确认 `up-0.2.3..HEAD` 是否解释了差异 |
| R2 | 8 处上游包改造没有上游 PR | 每次合并都要手工重放，且可能与上游新实现重复 | 按 6.3 逐步上游化，至少先把 plugin-manager 与 carrier 钩子推上去 |
| R3 | `vscode.patch.yml` 按 row id 关行 | 上游重命名/拆分行时静默失效（配置不报错，但界面面回来了） | 升级时逐条核对被关的行是否仍存在，最好加一条启动断言 |
| R4 | 公司网关写进 `package.json` 默认值 | 内网地址随公开包泄露的风险 | 保持"内网版/公开版只差默认值"的两份构建，公开导出前跑 scrubber |
| R5 | `.tooling/` 252 MB 已被提交，同时又被 `.gitignore` 忽略 | 仓库膨胀、`git status` 与文档描述矛盾 | 从索引移除并改写历史，或明确保留理由 |
| R6 | 208 文件未提交 + 46 个未跟踪（含 `shell-guard` 整包） | 无提交记录；12:52 的 VSIX 直接从磁盘打包、已包含未跟踪文件，但换机器无法复现，丢失也不可恢复 | 尽快分批提交，尤其先提交 `packages/guard/shell-guard` |
| R7 | 文档乱码（GBK 双重编码，如 `涓枃`、`鈹溾攢`）在 `READINESS_HANDOFF.md`、`PRODUCT.md`、`C9_C10_DEVELOPMENT.md` 等中大量存在 | 中文段落不可读，检索失效 | 新增内容一律 UTF-8；旧文件按需重写受影响的段落 |
| R8 | `dist/` 两份 VSIX 是 2026-11-24 的旧构建，源码已前进 | 拿 `dist/` 当验收物会验到旧行为 | 以 `apps/vscode/dsh-vscode.vsix` + `release.json` 为准，或在重建后重新记录 |
| R9 | `apps/web` 的两个 e2e 与 11 个快照依赖我们的界面改动 | 上游重构测试时冲突 | 升级时优先接受上游结构，再重新施加界面差异 |
| R10 | 未验证面：真实窗口的流式对话、审批、附件、多窗口恢复、真实网关 | 当前证据只到"能装、能启动、能构建" | 见 [WHAT_WE_DID.md](WHAT_WE_DID.md) 第五节，仍待人工验收 |
| R11 | 压缩 headroom 改为 32,768（上游默认 65,536），仅 Minimal 保留上游值 | 自动压缩阈值上移到窗口 80%，但若网关真实窗口小于 262,144，会先在服务端溢出 | 用真实网关核对窗口；必要时把常量调到 49,152 并重新生成 |
| R12 | 预设层替换每个预设的整个 `config` | 上游改预设模板后不重新生成，新增的工具行会静默消失 | 每次合并上游后跑 `prepare-presets-patch.mjs` 并 diff 生成结果 |
| R13 | 同版本重建不可分发 | 更新 feed 只接受严格更大的版本，同版本 VSIX 既不能覆盖安装也不能走 feed | 发版必须同时升扩展与 `dsh-base` 版本并重建运行时 |
| R14 | 公司窗口 262,144 从未被端点确认 | 压缩阈值与输出预算都建立在这个假设上 | 用真实 `/models` 响应核对 `context_window` |

## 八、本次核查做了什么

本报告由两轮组成：09:06 的首轮差异核查（只读加两处注释修复，未运行测试、未打包、未提交），以及 12:56 的复检（工作区新增外观令牌与预设层覆盖，VSIX 在 12:52 重建）。下表数字是复检时的快照，本文与目录索引的更新同样计入未提交改动。

已执行并记录的检查：

| 检查 | 结果 |
|---|---|
| `git log/tag/merge-base` 定位基线与祖先关系 | 0.2.2-alpha.2 → 0.2.2-rc.5 → 0.2.3-alpha.2 均为祖先链 |
| `git diff --stat up-0.2.3 HEAD` | 423 文件，+292,513/−336（含 `.tooling` 与锁文件） |
| 解析 `resources/app.asar` 头与 `dsh/package.json` | 得到 `dsh.exe` 的运行时包名、版本 0.2.2-rc.5、336 个依赖 |
| 对比两侧运行时依赖集合 | `dsh.exe` 独有 13、VSIX 独有 18 |
| `git diff --stat HEAD` / `--cached` | 208 文件 +7,486/−790；暂存 46 文件 +3,771/−14；未跟踪 46 |
| 校验 VSIX 与 `dist/` 的 SHA-256 | 与 `release.json`、`dist/SHA256SUMS.txt` 一致 |
| `apps/vscode/runtime/node.exe --version` | v24.19.0 |
| 全量变更文件的严格 UTF-8 扫描（首轮） | 2 个文件非法：`packages/llm/llm-pi-ai/src/stream.ts`、`packages/client/ui-sidebar/src/client/SidebarRoot.module.css`（已修复，见 8.1） |

本次修复（仅这两处，均为注释，无行为变化）：

- `stream.ts` 的注释里有一批被替换成 `?` 的破折号、省略号、箭头。修复后与 `up-0.2.3` 逐字节一致（同时消掉了此前的一处注释重排差异），因此该文件不再出现在我们的差异里。
- `SidebarRoot.module.css` 的注释同样受损；已按上游原文恢复破折号、省略号与 `(40–100px`，文件现在通过严格 UTF-8 校验，保留的 28 行差异仍是我们的侧栏改动。

### 8.1 复检（2026-12-01 12:56）

工作区在首轮报告之后又有新内容（外观令牌、预设层覆盖、VSIX 重建），复检结果：

| 检查 | 结果 |
|---|---|
| `git diff --stat HEAD`、未跟踪文件 | 208 文件 +7,486/−790；未跟踪 46 |
| VSIX 重建（12:52） | 309,275,853 B，SHA-256 `1e0c03ae9c38e3639658ff8b3e119c8698c7cda4c06e52ddd7591f048d61b538`，`release.json` 同值 |
| VSIX 内 `extension/profile/encoded-source.patch.yml` | 22,163 B，含 3 行 `headroomTokens: 32768` |
| VSIX 内客户端 bundle | `dsh-client-ui-theme`、`dsh-client-ui-workspace`、`dsh-client-ui-layout` 含外观令牌、Codex 行样式与 15px 行标题 |
| 二次 UTF-8 扫描（243 个变更文件） | 0 个非法 |

09:06–12:56 之间由另一轮工作完成、并记录在 [READINESS_HANDOFF.md](READINESS_HANDOFF.md) 的验证（本地记录，本轮未复跑）：扩展 typecheck 通过、61 文件 522 个测试通过、`smoke:composition` 以 23 个 bundle 起组合、`composition.spec.ts` 6/6、五套预设的 YAML 解析通过。

## 九、记录

| 项 | 值 |
|---|---|
| 本文快照时间 | 2026-12-01 |
| 对应 HEAD | `ad1428bf58` |
| 上游参照 | `up-0.2.3` = `4b399c39a6`（0.2.3-alpha.2） |
| `dsh.exe` 参照 | `9bf478edde`（0.2.2-rc.5）+ 本机安装的 Electron 44.7.0 |
| 当前 VSIX | 309,275,853 B，SHA-256 `1e0c03ae9c38e3639658ff8b3e119c8698c7cda4c06e52ddd7591f048d61b538`（2026-12-01 12:52 重建） |
| `dist/` 产物 | `090aa0c7…`（公开版）、`7fb1e717…`（内网版），2026-11-24 |
| 未提交改动 | 208 文件 +7,486/−790，46 个未跟踪文件 |
| 最近复检 | 2026-12-01 12:56 |

相关文档：[WHAT_WE_DID.md](WHAT_WE_DID.md)（产品面改动摘要）、[DEPLOY.md](DEPLOY.md)（部署与运维）、[ENCODED_SOURCE.md](ENCODED_SOURCE.md)（编码工具闭包）、[UPSTREAM_BACKPORTS_2026_11_19.md](UPSTREAM_BACKPORTS_2026_11_19.md)（选择性回移的 4 项修复）、[RUNTIME_COMPOSITION_REVIEW.md](RUNTIME_COMPOSITION_REVIEW.md)（运行时组合评审）、[UPGRADE_0_2_3_IMPACT.md](UPGRADE_0_2_3_IMPACT.md)（0.2.3 升级影响）。
