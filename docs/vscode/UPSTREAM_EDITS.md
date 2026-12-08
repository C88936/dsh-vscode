# 对上游 DSH 源码的改动清单与质量评估

2026-12-02 生成。范围是 HEAD 相对 `up-0.2.3`（0.2.3-alpha.2）的**修改**，不含新增包与新增文件；新增能力另见 [UPSTREAM_DIFF.md](UPSTREAM_DIFF.md)。

## 口径

| 类别 | 文件 | 说明 |
|---|---|---|
| 被改的上游源码 | 76 | `.ts`/`.tsx`/`.css`，不含测试 |
| 被改的上游测试 | 49 | 断言与期望 |
| 被改的文档 | 36 | README、locale、i18n |
| 被改的配置/清单 | 9 | `tsconfig.*`、`pnpm-workspace.yaml`、`.gitignore`、`package.json`、`cordis.patch.yml` |

合计 170 个路径。另有 45 个 `ui-settings-*` 文件属于“恢复上游已删代码”，不在本表，见 §4。

## 一、载体专属（VS Code 才需要，已门控）

| 改动 | 文件 | 门控 | 评估 |
|---|---|---|---|
| 传输钩子 `openResource`/`openExternal`/`openDiff` | `client/connection/src/client/index.ts` | 可选字段，缺省退回页内 | 类型设计正确，向后兼容 |
| 包资源枚举 `packageAssetReferences`/`packageOf` | `client/modules/src/index.ts` | 仅载体调用 | 有大小上限、错误边界与测试 |
| 菜单测量定位 | `ui-primitives/Menu.tsx` + 新增 `measure-menu-position.ts` | `body[data-dsh-vscode]` | 门控干净；新文件在 `src/` 根，alpha.3 已把该目录移到 `src/client/` |
| 原生打开外链、资源、整文件 diff | `ui-chat/apply.ts`、`ui-deliverables/*`（6）、`ui-sidebar-right/index.ts`、`ui-settings-general/CurrentVersionRow.tsx` | 钩子存在才走原生 | 功能正确；8 处 `__DSH_TRANSPORT__` 内联断言，缺统一声明 |
| 公司模型路由展示与保存 | `ui-settings-models/*`（6，含新增 `provider-model.ts`） | `setProviderModel` 钩子 | 只读展示合理；把内网路由逻辑放进上游设置页，合并冲突高 |
| 受管 Skills/MCP 页签 | `ui-agent-preset/src/client/index.ts` + 两个新增页签 | `managesExtensions` | 门控明确；约 2,000 行产品代码留在上游包内 |
| Markdown 图片媒体白名单 | `ui-primitives/src/markdown/render.tsx` | 同源校验 | 收窄而非放宽，安全 |

23 个源码文件。

## 二、通用能力（与 VS Code 无关，建议上游）

| 改动 | 文件 | 评估 |
|---|---|---|
| 离线 prepared bundle（闭包记录、digest、修复） | `boot/plugin-manager`（5） | 边界清晰、45 个测试，质量不低于上游 |
| 共享宿主重合成兜底 | `boot/app-boot`（2） | 有测试；`findBootstrapInclude` 是启发式，依赖 Loader 树只有一个根 Include |
| 配置基线层 `basePatches` | `boot/config-editor`（1） | 语义正确，注释完整 |
| 允许空 npm CDN 列表 | `boot/plugin-market`（1） | 小且正确，内网必需 |
| 整文件 diff `options.full` | `deliverables/workspace-changes`（3） | 可选参数，向后兼容，类型公开 |
| MCP 工具描述（redact + 512 截断） | `mcp/mcp-client`（2） | 有上限、有脱敏 |
| Windows 子进程诊断 | `subprocess/subprocess-local`（4）、`sandbox-local`、`pwsh-sandbox` | stderr 改 pipe 是行为变化，但只影响失败路径 |
| 本地 bundle 选择 UI | `ui-plugin-manager`（3） | 配合离线安装，门控在安装策略 |
| liveshare 分类 | `experimental/liveshare`（1） | 2 行，随 plugin-manager API |

25 个源码文件。

## 三、全局行为与外观（不是 VS Code 专属，风险最高）

| 改动 | 文件 | 影响面 |
|---|---|---|
| 侧栏宽度 280→238、最小 264→224、折叠 56→48 | `ui-layout/columns.ts` | Web、Desktop、VS Code 全部生效 |
| 侧栏收起时保留导航 | `ui-layout/stores.ts` | 同上 |
| 会话内容宽度自适应 880 上限 | `ui-conversation/ConversationWidthControls.tsx` | 同上 |
| 字体与配色令牌、Codex 外观、暗色红、`appearancePreset` | `ui-theme`（9） | 全局；`appearancePreset` 写入 DSH 设置 schema，属于持久化格式变更 |
| 侧栏行样式、标题、选中态 | `ui-sidebar`（2）、`ui-workspace/Rows.module.css`、`ui-session-panel`、`ui-agent-preset` 样式 | 全局 |
| Markdown 段落间距与行内代码墨色 | `ui-primitives/src/markdown/*`（2） | 全局 |
| 队列字体变量 | `ui-conversation/QueueDock.module.css` | 全局 |
| 新建草稿 `fresh: true` | `ui-workspace/navigation.ts` | 调用点决定，影响 Skill 卡片 |
| 组件样式与类型：`Menu.module.css`、`InlineEditor.module.css`、`Modal.tsx` | `ui-primitives`（3） | `Modal.tsx` 只是 `className?: string \| undefined`，编译适配痕迹 |
| 恢复 `settings.plugins.tab` 契约 | `ui-settings/src/client/contract/slots.ts`、`extensions/cordis-client-runner/slot-catalog.ts` | 与 §4 绑定 |

26 个源码文件，另有 2 个构建脚本（`scripts/`）。这一组是把“为 VS Code 调的外观”落到了所有形态上，也是 12 个快照与 5 个 e2e 断言被改的原因。

## 四、恢复上游已删代码

- `ui-settings-plugins`（22）与 `ui-settings-plugin-inventory`（23）：上游 `81aef2ec2d`（2026-11-13）删除并改到插件页，本仓库全量恢复，并在 `bundle/web-app/cordis.patch.yml` 挂成 Settings → 内置插件。
- 恢复版曾把 `TextSearchIndex` 换成 `String.includes`；2026-12-02 已恢复共享搜索索引（跨语言匹配），`dsh-shell-guard`、`dsh-tool-fs-encoded-source`、`vscode-editor`、`vscode-bundled-skills` 这些硬编码仍保留。
- 另有 8 个 `ui-primitives/src/*` 改动落在 alpha.3 已删除的旧路径上（`Menu.tsx`、`Modal.tsx`、`InlineEditor.module.css`、`markdown/*`）。

## 五、结论

**是否都基于 VS Code**：不是。76 个被改的源码文件里 23 个是载体专属，25 个是通用能力，26 个是全局外观/行为，2 个是构建脚本；真正的 VS Code 改动约占三成。

**质量分层**：

- 与上游同档：plugin-manager 离线 bundle、workspace-changes 整文件 diff、传输钩子类型、包资源枚举、MCP 描述、Windows 诊断、config-editor 基线。这些是合格的补丁，部分建议上游。
- 已归位（2026-12-02）：`packages/client/web/src/base.css` 的 `body{padding:0}` 已删除，载体已有的 `body[data-dsh-vscode]{all:revert}` 会回到浏览器默认（padding 0），该文件与上游一致。
- 已回退（2026-12-02）：`Modal.tsx` 的类型放宽与 `ConversationRoot.module.css` 的 9 行注释空白；`ui-theme` 立面滚动不变量与 `model-list-catalog` 重试按钮两处测试失败已修复。仍需整改：8 处内联传输断言、全局 UI 默认值无可配置开关、`appearancePreset` 进入设置 schema 无升级说明。
- 低于上游基线：45 个恢复文件（硬编码 + 上游已删决策；搜索已在 2026-12-02 恢复为共享索引）、8 个老路径改动（合并即丢失）、编码读取包复制 `read`/`grep`（alpha.3 已改，落地即过期）。

**优先级**：先处理 §4（删除或迁移），再给 §3 的全局默认值加开关或迁回 `apps/vscode`，最后把 §2 的通用能力推上游；§1 只需把内联断言收敛成一份契约。
