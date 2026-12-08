# 上游改动与重适配成本清单

English summary: every edit this fork makes inside upstream DSH source, scored by how much re-reading it costs on each upstream import, so an upgrade reviews the high-cost list instead of the whole merge diff.

这份清单回答一个问题：**下次升级 DSH 时，哪些地方必须重读、重测。**

它不判定改动"对不对"。在 DSH 源码上改动是正常手段；要避免的是**为了迁就旧适配而回退上游新逻辑**，以及**每次升级都要重新看懂同一批代码**。

数据来源：[divergence-ledger.yml](divergence-ledger.yml)。改动一处功能或新增补丁时，台账与本文同时更新（本文由脚本生成，重跑即同步）。

## 成本分级

| 成本 | 含义 | 升级时怎么对待 |
|---|---|---|
| 高 | 打进上游文件的增量 | 每次导入逐条重读，运行对应测试 |
| 中 | 自有包，依赖上游接口 | 上游接口有变更时检查 |
| 低 | 部署配置、恢复代码、自有包 | 通常不用动 |

## 升级流程（固定动作）

1. 拉取上游最新，先读 release notes 与 diff，弄清它改了什么。
2. 对每个冲突点判断：改我们的代码，还是在上游文件上加最小增量。
3. **上游新结构优先**：可以调整我们的代码，不能把上游的新判断改回旧样子。
4. 每次选择只改一处，记录理由到台账；改完构建 + 测试。
5. 收敛时只做行为不变的迁移；没有测试覆盖的先补测试。

## 总览（台账 32 条）

| 成本 | 条目数 |
|---|---|
| 高 | 25 |
| 中 | 3 |
| 低 | 4 |

## 明细

### 高成本（25 条）

| id | 上游路径 | 原因 | 升级时 |
|---|---|---|---|
| `plugin-manager-offline-bundle` | `packages/boot/plugin-manager/src/local-bundle.ts`<br>`packages/boot/plugin-manager/src/index.ts`<br>`packages/boot/plugin-manager/src/types.ts`<br>`packages/boot/plugin-manager/src/operations.ts`<br>`packages/boot/plugin-manager/src/tools.ts`<br>`packages/boot/plugin-manager/src/bundle-detail.ts` | 内网无 npm 源，离线 prepared bundle 安装 | 打进上游文件，每次导入都要重读并重测 |
| `plugin-market-empty-cdn` | `packages/boot/plugin-market/src/index.ts` | 内网关闭公共 npm 文件读取 | 打进上游文件，每次导入都要重读并重测 |
| `config-editor-base-patches` | `packages/boot/config-editor/src/index.ts` | 重置配置时回到部署基线而非上游默认 | 打进上游文件，每次导入都要重读并重测 |
| `company-model-route-ui` | `packages/client/ui-settings-models/src/**` | 公司网关只给模型 id，需要只读展示与每模型容量 | 可迁到载体或自有包，迁出后成本降为中/低 |
| `carrier-transport-hooks` | `packages/client/connection/src/client/index.ts` | 无 HTTP 载体需要原生打开外链/资源/diff | 打进上游文件，每次导入都要重读并重测 |
| `carrier-package-assets` | `packages/client/modules/src/index.ts` | webview 载体自己物化插件资源 | 打进上游文件，每次导入都要重读并重测 |
| `carrier-menu-measurement` | `packages/client/ui-primitives/src/client/Menu.tsx`<br>`packages/client/ui-primitives/src/client/Menu.module.css`<br>`packages/client/ui-primitives/src/client/measure-menu-position.ts` | webview 没有 CSS anchor 定位，需要测量 | 打进上游文件，每次导入都要重读并重测 |
| `carrier-native-open` | `packages/client/ui-deliverables/src/**`<br>`packages/client/ui-sidebar-right/src/client/index.ts`<br>`packages/client/ui-chat/src/client/apply.ts`<br>`packages/client/ui-settings-general/src/client/CurrentVersionRow.tsx` | 原生 diff、原生打开、外链与版本行交给载体 | 打进上游文件，每次导入都要重读并重测 |
| `moved-path-edits` | `packages/client/ui-primitives/src/client/InlineEditor.module.css`<br>`packages/client/ui-primitives/src/client/index.ts`<br>`packages/client/ui-primitives/src/client/markdown/**` | alpha.3 把 src/* 移到 src/client/*；自研改动已随迁移落在新路径 | 打进上游文件，每次导入都要重读并重测 |
| `cordis-service-hint` | `packages/extensions/cordis-host-runner/src/inspect-providers.ts` | 未知 Service 名时回列可用 key；上游把 providers.ts 移到这里，提示随迁移保留 | 打进上游文件，每次导入都要重读并重测 |
| `carrier-managed-tabs` | `packages/client/ui-agent-preset/**`<br>`packages/client/ui-primitives/src/client/SplitAddButton.tsx`<br>`packages/client/ui-primitives/src/client/SplitAddButton.module.css` | 受管 Skills/MCP 页签只在载体下注册 | 可迁到载体或自有包，迁出后成本降为中/低 |
| `carrier-markdown-media` | `packages/client/ui-primitives/src/client/markdown/render.tsx` | 载体同源的媒体路由 | 打进上游文件，每次导入都要重读并重测 |
| `global-ui-defaults` | `packages/client/ui-layout/src/client/columns.ts`<br>`packages/client/ui-layout/src/client/stores.ts`<br>`packages/client/ui-layout/src/client/AppFrame.module.css`<br>`packages/client/ui-layout/src/client/theme-presenter.ts`<br>`packages/client/ui-conversation/src/**`<br>`packages/client/ui-sidebar/src/client/**`<br>`packages/client/ui-workspace/src/client/rows/Rows.module.css`<br>`packages/client/ui-session-panel/src/client/ProjectRow.module.css`<br>`packages/client/ui-theme/**` | VS Code 适配需要的宽度与外观默认值，按产品要求保留；合并时重放（页面 padding 已移回载体） | 打进上游文件，每次导入都要重读并重测 |
| `app-boot-recompose-fallback` | `packages/boot/app-boot/src/index.ts`<br>`packages/boot/app-boot/src/profile-context.ts` | 共享宿主用另一个 Context 触发重合成 | 打进上游文件，每次导入都要重读并重测 |
| `workspace-changes-full-diff` | `packages/deliverables/workspace-changes/src/**` | 原生 diff 需要整文件两侧文本 | 打进上游文件，每次导入都要重读并重测 |
| `mcp-tool-descriptions` | `packages/mcp/mcp-client/src/**` | 设置页需要工具描述 | 打进上游文件，每次导入都要重读并重测 |
| `windows-subprocess-diagnostics` | `packages/subprocess/subprocess-local/src/**`<br>`packages/sandbox/sandbox-local/src/index.ts`<br>`packages/shell/pwsh-sandbox/src/index.ts` | Windows 子进程失败缺少 stderr | 打进上游文件，每次导入都要重读并重测 |
| `liveshare-endpoint-classification` | `packages/experimental/liveshare/src/endpoint-classification.ts` | 新 owner-only 接口 | 打进上游文件，每次导入都要重读并重测 |
| `ui-plugin-manager-local-bundle` | `packages/client/ui-plugin-manager/src/client/local-bundle-path.ts`<br>`packages/client/ui-plugin-manager/src/client/index.ts`<br>`packages/client/ui-plugin-manager/src/client/locales.ts`<br>`packages/client/ui-plugin-manager/src/client/PluginManagerPage.module.css`<br>`packages/client/ui-plugin-manager/src/client/PluginManagerPage.tsx` | VS Code 通过原生选择器选取本地插件文件夹或压缩包，并沿用上游安装确认流程 | 打进上游文件，每次导入都要重读并重测 |
| `workspace-fresh-draft` | `packages/client/ui-workspace/src/client/navigation.ts` | 从 Skill 卡片开新会话 | 打进上游文件，每次导入都要重读并重测 |
| `codex-markdown-surface` | `packages/client/ui-chat/src/client/chat/AssistantMarkdown.tsx`<br>`packages/client/ui-chat/src/client/chat/AssistantMarkdown.module.css` | Codex 外观下的助手正文墨色，按 body 属性生效 | 可迁到载体或自有包，迁出后成本降为中/低 |
| `transport-inline-casts` | `packages/client/ui-chat/src/client/apply.ts`<br>`packages/client/ui-deliverables/src/client/index.ts`<br>`packages/client/ui-plugin-manager/src/client/local-bundle-path.ts`<br>`packages/client/ui-settings-general/src/client/CurrentVersionRow.tsx`<br>`packages/client/ui-settings-models/src/client/provider-model.ts`<br>`packages/client/ui-sidebar-right/src/client/native-open.ts`<br>`packages/client/ui-agent-preset/src/client/index.ts` | 载体钩子是跨 realm 边界，各消费者只声明自己用的钩子并校验回值；不合并成受信任的全局类型 | 打进上游文件，每次导入都要重读并重测 |
| `fork-theme-follows-workbench` | `packages/client/ui-theme/src/client/index.ts` | 深色窗口里 DSH 用浅色主题；system 偏好在上游 buildSnapshot 内解析，插件只能覆盖 token，需上游提供工作台主题钩子 | 打进上游文件，每次导入都要重读并重测 |
| `post-test-plugin-manager-diagnostic` | `packages/boot/plugin-manager/src/diagnostic.ts` | 测试后发现问题顺手修；诊断输出属于通用改进 | 打进上游文件，每次导入都要重读并重测 |
| `post-test-plugin-page-presentation` | `packages/client/ui-plugin-manager/src/client/PluginManagerPage.tsx`<br>`packages/client/ui-plugin-manager/src/client/presentation.ts` | 测试后发现问题顺手修；插件页呈现属于通用改进 | 打进上游文件，每次导入都要重读并重测 |

### 中成本（3 条）

| id | 上游路径 | 原因 | 升级时 |
|---|---|---|---|
| `encoded-source-reader` | `packages/fs/tool-fs-encoded-source/**` | GB18030 的 VB6/C# 源码读取 | 自有包，上游接口变化时才需要跟随 |
| `shell-guard` | `packages/guard/shell-guard/**` | 网络共享与工作区外的批量删除保护 | 自有包，上游接口变化时才需要跟随 |
| `copied-read-grep` | `packages/fs/tool-fs-encoded-source/src/read.ts`<br>`packages/fs/tool-fs-encoded-source/src/read-render.ts`<br>`packages/fs/tool-fs-encoded-source/src/grep.ts` | 复制了上游 read/grep 的实现；上游没有 decoder seam，薄封装要先上游化接口，暂按 fork 自有包维护 | 自有包，上游接口变化时才需要跟随 |

### 低成本（4 条）

| id | 上游路径 | 原因 | 升级时 |
|---|---|---|---|
| `test-support-theme-snapshot` | `packages/test-support/client-runtime/src/theme.ts` | ThemeSnapshot 增加 appearancePreset 后，测试夹具补默认值 | 配置或恢复代码，升级通常不用改 |
| `plugins-settings-link-removed` | `packages/client/ui-plugin-manager/src/client/PluginsSettingsLink.tsx` | 恢复的「内置插件」section 占用了 settings.section 的 plugins id，这个入口会重复注册 | 配置或恢复代码，升级通常不用改 |
| `restored-settings-packages` | `packages/client/ui-settings-plugins/**`<br>`packages/client/ui-settings-plugin-inventory/**`<br>`packages/client/ui-settings/src/client/contract/slots.ts`<br>`packages/bundle/web-app/cordis.patch.yml`<br>`packages/extensions/cordis-client-runner/src/client/slot-catalog.ts` | 上游 81aef2ec2d 已删除并改到插件页；本仓库保留「内置插件」页，路径是分叉新增，不与上游冲突 | 配置或恢复代码，升级通常不用改 |
| `build-config` | `tsconfig.base.json`<br>`tsconfig.client.json`<br>`tsconfig.host.json`<br>`pnpm-workspace.yaml`<br>`.gitignore`<br>`scripts/gen-tool-catalog.ts`<br>`packages/extensions/cordis-host-runner/src/api-catalog.ts`<br>`packages/extensions/cordis-client-runner/src/client/api-catalog.ts` | 自研包所需的构建配置及根据实际服务生成的目录 | 配置或恢复代码，升级通常不用改 |

## 每次导入前自检

1. 本文与台账条目数一致。
2. 高成本项逐条重读；对应测试必须跑过。
3. 出现"把上游新逻辑改回旧样子"的改动时，回退并改写我们的适配。
4. 能降级的（迁到载体或自有包）当场降级，并更新台账。
