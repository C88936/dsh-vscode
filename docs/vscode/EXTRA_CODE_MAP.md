# 额外代码与功能对照明细

English summary: this document describes every feature this fork adds on top of upstream DSH, and for each feature names the code that implements it, the entry the user reaches it through, the action the next upstream import needs, and the test that proves it. Path-level machine data lives in [divergence-ledger.yml](divergence-ledger.yml); per-file classification lives in [UPSTREAM_EDITS.md](UPSTREAM_EDITS.md); merge rules live in [DIVERGENCE_POLICY.md](DIVERGENCE_POLICY.md).

## 怎么读

- **产品视角**：每节先讲「用户看到什么」，再讲为什么需要它。
- **开发视角**：看「实现」里的文件和关键逻辑，以及「入口与配置」。
- **升级视角**：只看每节的「每版动作」，或开头总览表里那一列。

一个功能可能同时涉及三类代码，文档里分别标注：

- **自有包**：`packages/` 下新增的独立包，或 `apps/vscode`，不参与上游源码重放。
- **补丁**：改在上游源码里的本地改动，每版导入要重放。
- **恢复**：上游删掉、我们保留下来的代码。

## 总览

| # | 功能 | 一句话 | 代码类型 | 每版动作 |
|---|---|---|---|---|
| 1 | VS Code 形态 | 在 VS Code 侧边栏里跑 DSH，零外部依赖 | 自有（`apps/vscode`） | 跟随客户端公共 API 适配 |
| 2 | 多窗口共享宿主 | 多个窗口共用一个 DSH 进程 | 自有 + 补丁（`app-boot`） | 跟随启动链 |
| 3 | 终端后端 | 命令跑在进程内沙箱或 VS Code 集成终端 | 自有 + 补丁 | 跟随终端服务接口 |
| 4 | 原生打开与 diff | 文件/链接/图片/Office 交给 VS Code 或系统打开 | 补丁 | 跟随 UI 重写 |
| 5 | 内网裁剪 | 关掉不需要的页面与网络能力 | 组合层（profile） | 上游新增页面时重新判断 |
| 6 | 更新分发 | 共享目录 + `release-feed.json` | 自有（脚本 + 扩展） | 跟随打包流程 |
| 7 | 离线运行时 | VSIX 自带 Node/pnpm/DSH/Office | 自有（deploy + 脚本） | 上游依赖变化时重打 |
| 8 | 公司模型路由 | 只读端点、模型发现、每模型容量 | 补丁 + 部署层 | 冲突高发，逐版重放 |
| 9 | 输出预算与模型闸门 | 自动估算输出上限；未选模型时拦截请求 | 部署层 | 跟随模型配置结构 |
| 10 | 离线插件安装 | 本地 bundle 安装 + 待重启提示 | 补丁（plugin-manager）+ 自有 UI | 跟随插件管理器重构 |
| 11 | 受管 Skills/MCP 页签 | 在设置里管理技能与 MCP | 补丁（ui-agent-preset） | 跟随槽位契约 |
| 12 | 内置插件页 / 插件清单 | 恢复上游删掉的两个设置页 | 恢复 | 跟设置 schema |
| 13 | 编码源码读取 | GB18030 的 VB6/C# 源码可读可搜 | 自有包 | 保持；上游开放解码则改薄 |
| 14 | 外壳命令守卫 | 拦截批量删除与网络共享写操作 | 自有包 | 跟随守卫接口 |
| 15 | Codex 外观 | 字体、调色板、侧栏宽度 | 补丁（全局 UI） | 核对上游是否重做界面 |
| 16 | 目录选择器 | 插件页选本地目录时弹系统对话框 | 自有（扩展） | 跟随插件页 |

---

# 一、VS Code 里的 DSH

## 1.1 扩展形态与启动

### 用户看到什么

安装 VSIX 后，VS Code 侧边栏出现 DSH 视图，点开就是完整的 DSH 聊天界面。命令面板里有 `DSH: Open Chat`、`DSH: New Session`、`DSH: Search Sessions`、`DSH: Fork Session`、`DSH: Restart Host`、`DSH: Show Log`。

### 为什么需要

上游 DSH 有三种形态：CLI、Web（启动 HTTP 服务）、Desktop（Electron 窗口）。公司只分发 VS Code 扩展，要求目标机不装 Node、不监听端口、不弹独立窗口。所以这里把 DSH 作为**扩展的伴随进程**启动，用 stdio 承载页面。

### 实现

- 扩展入口 `apps/vscode/src/extension.ts`；启动流程在 `src/host/boot.ts`。
- 伴随进程：`ensure-host.ts` 负责拉起与探活，`host.ts` 管理生命周期，`companion-bridge.ts` 负责与 VS Code 侧的桥接；进程入口是构建产物 `lib/companion.cjs`。
- 传输：`bridge.ts` / `shared-bridge.ts` 用 stdio JSON 把 DSH 的 RPC 转发给 webview；webview 侧通过 `window.__DSH_TRANSPORT__` 拿到原生能力（打开资源、打开外链、打开 diff、选目录），每个消费者只声明自己用的钩子并校验回值。
- 视图：`src/view/**` 注册侧边栏 webview 与命令，`src/webview/**` 负责把客户端产物注入 webview。
- 工作区登记：`workspace-registration.ts` 把当前窗口的文件夹注册成 DSH 的 Workspace。

### 入口与配置

| 配置 | 作用 |
|---|---|
| `dsh.runtimePath` | 指定 DSH 运行时目录（默认用 VSIX 内置的） |
| `dsh.nodePath` | 指定 Node 可执行文件 |
| `dsh.terminalBackend` | 终端后端，见 1.3 |
| `dsh.localPlugins` | 额外的本地插件目录 |

### 每版动作

不是上游源码补丁，但**跟着客户端公共 API 走**：槽位契约、`/client` 入口、传输边界校验、React 版本。α3 这次就改了 React 19 和 `ui-slots`/`ui-primitives` 的入口路径。

### 验证

扩展测试 61 个文件 / 524 用例；冒烟脚本 `boot-smoke.ts`、`companion-smoke.mjs`、`shared-host-attach-smoke.ts`。

### 出口

载体本身，长期保留。

## 1.2 多窗口共享宿主

### 用户看到什么

同时开几个 VS Code 窗口，它们共用同一个 DSH 进程和同一份 Workspace 注册表；关掉其中一个窗口，其它窗口的工作不受影响。

### 为什么需要

Web 形态每个进程一套服务；VS Code 用户习惯多窗口，每个窗口都起一套进程会重复占用内存、抢端口、彼此看不到会话。

### 实现

- `apps/vscode/src/host/shared-host-process.ts`：窗口间用 spawn 锁竞争，赢的窗口以 detached 方式启动 `lib/companion.cjs` 的 serve 模式，之后所有窗口通过 `attachSharedHost` 连上去。
- `shared-bridge.ts`：把每个窗口的传输接到共享进程上。
- 宿主侧补丁 `packages/boot/app-boot/src/index.ts`、`profile-context.ts`：用另一个 Context 触发重合成，避免共享宿主时组合状态丢失。

### 每版动作

跟随 `app-boot` 的启动链和 Profile Context 结构；冒烟脚本会直接暴露断裂。

### 验证

`apps/vscode/scripts/shared-host-attach-smoke.ts`、`shared-host-crash-smoke.ts`、`shared-plugin-smoke.ts`。

### 出口

宿主侧补丁可提上游；扩展侧保留。

## 1.3 终端后端

### 用户看到什么

设置 `dsh.terminalBackend` 选两种：`local` 用进程内沙箱和权限预设；`vscode` 直接跑在 VS Code 集成终端里（没有沙箱，但用户能看见命令）。Agent 执行 shell 命令时，用户能在终端里看到输出。

### 实现

- 扩展侧 `apps/vscode/src/host/terminal.ts`：把命令写进集成终端，靠 shell integration 回传输出和退出码。
- 组合层：`apps/vscode/profile/vscode.patch.yml` 按 `terminalBackend` 选择 `terminal-local` 或 `terminal-vscode` 行。
- 终端服务本身是上游包，我们只提供适配器。

### 每版动作

跟随上游终端服务的接口；配置项是部署可变项，不改默认值。

### 验证

扩展测试里的终端用例（`tests/terminal.spec.ts`）。

### 出口

保留：这是 VS Code 集成的一部分。

## 1.4 原生打开与 diff

### 用户看到什么

- 聊天里的文件链接、外链、图片、Office/PDF：点开交给 VS Code 或系统程序打开。
- 改动文件卡片：点开是 VS Code 的原生 diff，比较本轮开始与结束的全文，不写临时文件、不动用户缓冲区。
- 会话标题的版本行显示载体自己的版本号。

### 为什么需要

上游 Web 在页面内打开文件、在页面内看 diff。webview 里没有这些能力，也不该把文件内容塞进页面。

### 实现

- 传输钩子：`packages/client/connection/src/client/index.ts` 增加 `openResource` / `openExternal` / `openDiff`，缺省回退到页面内行为。
- 客户端派发：`ui-deliverables/**`（文件卡片）、`ui-sidebar-right/src/client/index.ts`（右栏导航）、`ui-chat/src/client/apply.ts`（外链）、`ui-settings-general/CurrentVersionRow.tsx`（版本行）。
- 宿主实现：`apps/vscode/src/host/diff.ts` 用内存里的 `dsh-diff` URI 打开原生 diff，关闭后保留最多 20 组比较；`editor.ts` 负责定位到行。
- 差分数据来自补丁 `packages/deliverables/workspace-changes/src/**` 的整文件全文选项。

### 每版动作

跟随 UI 包的重写和传输接口变化；α3 重写了 deliverables 相关组件，冲突中等。

### 验证

`packages/client/ui-deliverables/tests/*`（含 `present-open.host.spec.ts`）、扩展侧 `diff` 相关用例。

### 出口

保留在 fork：这是 webview 载体专属能力。

## 1.5 内网裁剪

### 用户看到什么

界面里没有：HTTP 前端入口、HMR 开发入口、文件树、文档预览、终端面板、浏览器页、Office→PDF 转换、账号与会话日志上传。目录选择走系统对话框而不是浏览器 API。

### 为什么需要

内网不发这些能力；少一个入口就少一份攻击面和一份维护面。

### 实现

`apps/vscode/profile/vscode.patch.yml` 按行 id 禁用对应插件；`apps/vscode/profile/encoded-source.patch.yml` 在预设里挂载编码读取与 shell-guard。

### 每版动作

上游新增页面/插件时决定是否也裁剪；行 id 改名会导致禁用失效，要跟着改。α3 把工具执行器改名 `tool-registry-*`、Office 工具改名 `document_*`，这次已经跟了。

### 验证

`apps/vscode/scripts/composition-smoke.ts` 检查组合是否按预期加载；实机检查界面。

### 出口

留在 profile 组合层。

## 1.6 更新分发

### 用户看到什么

命令 `DSH: Check for Updates` / `DSH: Install Update`；默认从共享目录取更新，启动时检查一次，之后每 60 分钟一次。

### 实现

- 扩展侧 `apps/vscode/src/host/update/controller.ts`（检查、下载、安装）与 `share.ts`（共享目录读取）。
- 打包侧 `apps/vscode/scripts/package-release.mjs` 生成发布包与 `release-feed.json`；`publish-update.mjs`、`publish-share.ps1` 投递到共享目录（后者不依赖 Node）。
- 配置：`dsh.update.feedUrl`、`dsh.update.checkIntervalMinutes`。

### 每版动作

跟随打包脚本与 VSIX 内容变化；更新源是部署配置，不改默认。

### 验证

打包后实机走一次检查/安装；`package-vsix.mjs` 产物与 `release.json` 一致。

### 出口

保留：发行物的一部分。

## 1.7 离线运行时

### 用户看到什么

装完 VSIX 就能用，目标机不需要 Node、pnpm、Python、Git。

### 实现

- `apps/vscode/scripts/prepare-runtime.mjs`、`prepare-standalone-runtime.mjs`、`runtime-layout.mjs` 准备内嵌运行时。
- `apps/vscode/deploy/package.json` 声明运行时依赖闭包，装进 `deploy/node_modules/**`。
- Office 载荷：`apps/vscode/scripts/office-payload.mjs`。

### 每版动作

上游运行时依赖变化（Node 版本、包集合）时重新准备；`dsh.runtimePath` 可覆盖为外部运行时。

### 验证

`boot-smoke.ts`、`office-smoke.ts`，以及打包后的实机启动。

### 出口

保留：发行物的一部分。

---

# 二、模型

## 2.1 公司模型路由

### 用户看到什么

设置 → 模型页里，公司网关的地址是只读的；模型列表来自网关的 `/models`；每个模型可以编辑上下文窗口和输出上限；可以在列表里切换并保存模型 id。命令面板有 `DSH: Configure Company Endpoint`、`DSH: Select Company Model`。

### 为什么需要

公司网关只返回模型 id，不提供目录元数据；端点由部署预置，用户在设置页改了也会被启动 overlay 覆盖，所以必须是只读展示而不是可编辑字段。

### 实现

部署侧：

- `apps/vscode/profile/vscode.patch.yml` 预置 provider 与模型默认值。
- `apps/vscode/src/host/profile-route.ts`：把 provider 与模型默认值写进生成的部署补丁，并跟随端点变化清理旧选择。
- `apps/vscode/src/host/company-models.ts`：启动时读 `/models`，结果缓存 15 分钟；网关暂时不可用时回退到预置模型，列表不会缩水。
- `apps/vscode/src/host/model-select.ts`：解析 `/models` 响应，得到 `ListedCompanyModel`。

客户端：

- `packages/client/ui-settings-models/src/client/ProviderEditor.tsx`：`deploymentOwned` 判定（pi-ai 布局 + provider 等于载体声明的路由）、端点值取 overlay 继承层、`readOnly`、部署提示、合并的 `aria-describedby`。
- `ModelsSection.tsx`：把 `deploymentOwnedRoute` 和 `saveProviderModel` 传给编辑器。
- `ModelListEditor.tsx`：每模型容量提示、保存模型 id、失败重试。
- `provider-model.ts`：载体保存钩子的类型与调用。

### 每版动作

**冲突高发区**。上游每次改 provider 编辑器，都要把 `deploymentOwned` 那组行为按新结构重放；重点核对端点字段的位置、props 接口、模型列表组件的结构。

### 验证

`apps/vscode/tests/company-route.integration.spec.ts`：发现模型 → 保存 → 重启 → 仍连到选定模型的端点（约 42 秒）；`ui-settings-models` 的组件测试。

### 出口

抽成通用的"部署拥有路由"能力后上游化；在那之前保持补丁。

## 2.2 输出预算与未配置模型闸门

### 用户看到什么

网关不报输出上限时，模型卡片显示一个合理值而不是空；还没选模型时发消息，会被明确提示"先选模型"，而不是发一个必然 404 的请求。

### 实现

- `apps/vscode/src/host/provider.ts`：`companyOutputBudget` 按上下文的 1/16 估算并封顶 16,384；上下文未报时公司端点按 262,144、其它端点按 1,048,576 回退。
- `apps/vscode/src/host/model-gate.ts`：把一个小插件写进启动目录，通过 `llm/stream` 瀑布拦截 `UNCONFIGURED_MODEL_ID`，返回可操作的错误。

### 每版动作

跟随模型配置结构与 `llm/stream` 瀑布接口；数值是部署参数，可按现场调。

### 验证

`ui-settings-models` 的容量提示用例；实机未选模型时发消息。

### 出口

预算数值可上游化为 provider 配置；闸门是部署行为，保留。

---

# 三、插件

## 3.1 离线插件安装与待重启

### 用户看到什么

Plugins 页可以选"本地目录/包"安装；安装完成提示"需要重启"；重启后状态一致；本地安装受策略约束。

### 为什么需要

内网没有 npm 源，插件以准备好的 bundle 分发；DSH 进程启动时才加载插件，写完文件必须明确告诉用户哪些改动等着重启。

### 实现

代码清单：`plugin-manager` 的 `local-bundle.ts`（bundle 格式、校验、安装）、`index.ts`（安装策略、待重启记账五个方法）、`types.ts`/`operations.ts`/`tools.ts`/`bundle-detail.ts`；前端 `ui-plugin-manager` 的本地路径入口与文案；宿主侧 `local-path-picker.ts` 提供系统对话框。

### 每版动作

跟随插件管理器重构。α3 把列表读取拆成 `listing(only?)` 与 `readBundles(only?)`，我们的记账方法要跟着签名走。

### 验证

`packages/boot/plugin-manager/tests/` 22 个测试文件；`apps/vscode/scripts/offline-bundle-smoke.ts`、`shared-plugin-smoke.ts`、`shared-host-crash-smoke.ts`。

### 出口

上游化（本地 bundle 作为一种安装来源）。

## 3.2 受管 Skills/MCP 页签

### 用户看到什么

设置 → 内置插件/受管扩展里有 Skills 与 MCP 两个页签：列出技能和 MCP 服务器、逐个启用禁用、打开技能文件、测试 MCP 连接、删除受管条目。

### 为什么需要

上游 Web 形态没有"内网维护面"；公司需要让用户自己开关技能和 MCP，而不改配置文件。

### 实现

- `packages/client/ui-agent-preset/src/client/index.ts` 注册两个页签，`ManagedSkillsTab.tsx`、`ManagedMcpTab.tsx` 实现界面，`locales/managed-skills.ts`、`locales/managed-mcp.ts` 提供文案与命名空间增强。
- 宿主侧 `apps/vscode/src/host/managed-extensions.ts` 提供技能目录、技能文件打开、策略读写。
- 门控：只在 `managesExtensions` 的载体下注册。

### 每版动作

跟随槽位契约与设置页结构；约 2,000 行，改动集中在页签内部。出口是把这两个页签迁到 `apps/vscode` 或上游的插件管理面。

### 验证

`packages/client/ui-agent-preset/tests/*` 的页签用例。

## 3.3 内置插件页与插件清单

### 用户看到什么

设置 → 内置插件：列出内置插件、可查看路径、可搜索；插件清单页展示模块、入口 id、标题、描述。

### 为什么需要

上游 2026-11-13 把这两个页删掉并进了插件页；公司需要独立的内置插件维护面。

### 实现

- `packages/client/ui-settings-plugins/**`（恢复的页）
- `packages/client/ui-settings-plugin-inventory/**`（含跨语言 `TextSearchIndex` 搜索）
- 槽位契约 `packages/client/ui-settings/src/client/contract/slots.ts` 的 `settings.plugins.tab`
- 挂载 `packages/bundle/web-app/cordis.patch.yml`
- 生成物 `packages/extensions/cordis-client-runner/src/client/slot-catalog.ts`（用 `gen-client-catalog` 重生成）

### 每版动作

跟上上游设置项 schema 的增删；生成物必须重生成，否则槽位目录对不上。

### 验证

两个包各自的组件测试与搜索用例。

## 3.4 目录选择器

### 用户看到什么

插件页点"选择本地目录"时，弹 Windows 原生对话框，而不是浏览器目录选择。

### 实现

`apps/vscode/src/host/local-path-picker.ts`：文件与目录分成两种请求，因为原生对话框不能同时选两者；只接受 companion 本机能访问的 `file:` 路径，远程/虚拟文件系统直接拒绝。

### 每版动作

跟随插件页的安装入口；保留。

---

# 四、工具与守卫

## 4.1 编码源码读取

### 用户看到什么

让 agent 读 VB6/C# 源码时不再乱码，`read`/`grep` 的工具名、参数、结果字段与原生命令一致。

### 为什么需要

上游 `read` 只接受严格 UTF-8；内网混合代码库大量 GBK/GB18030 文件，读不出来也搜不到。

### 实现

- 新包 `packages/fs/tool-fs-encoded-source/**`：先按严格 UTF-8 解码，失败后按扩展名（`.cls/.bas/.frm/.ctl/.pag/.vbp/.cs/.csproj`）回退 GB18030。
- 复制了上游 `read`/`grep` 的实现（上游没有 decoder seam，薄封装做不到）。
- 预设挂载：`apps/vscode/profile/encoded-source.patch.yml`、`apps/vscode/deploy/encoded-source/presets.patch.yml`。

### 每版动作

保持自有包；关注上游是否开放解码接口，开放了就改成薄插件。

### 验证

`packages/fs/tool-fs-encoded-source/tests/` 5 个测试文件。

## 4.2 外壳命令守卫

### 用户看到什么

agent 试图批量删除文件、或在网络共享（X:/Y: 映射）上做写操作时被拦下，并说明原因。

### 实现

`packages/guard/shell-guard/**`：在 `ctx.tools.guard()` 层拦截，只读操作放行；随预设自动挂载。

### 每版动作

跟随工具守卫接口；独立包，冲突少。

### 验证

包内测试；实机用危险命令验证。

### 出口

可提上游作为可选插件。

---

# 五、界面与外观

## 5.1 Codex 外观

### 用户看到什么

正文字体 Noto Sans SC、侧栏标题 15px、独立深浅色调色板、品牌字重；外观可以在设置里切换，`appearancePreset` 会持久化。

### 实现

- `packages/client/ui-theme/**`：字体、调色板、外观预设，`appearancePreset` 写入 DSH 设置 schema（属于持久化格式变更）。
- `packages/client/ui-chat/src/client/chat/AssistantMarkdown.tsx`、`.module.css`：助手正文墨色按 `body[data-dsh-vscode]` 生效。

### 每版动作

上游重做主题/布局时核对数值是否仍成立；`appearancePreset` 要跟设置 schema。

### 验证

`ui-theme` 测试；组装后的页面截图对照。

## 5.2 布局默认值

### 用户看到什么

侧栏默认 238px、最小 224px、折叠后 48px；折叠时保留导航；会话内容宽度上限 880；队列字体等细节。

### 实现

`ui-layout`（`columns.ts`、`stores.ts`、`AppFrame.module.css`、`theme-presenter.ts`）、`ui-conversation/**`、`ui-sidebar/**`、`ui-workspace/Rows.module.css`、`ui-session-panel/ProjectRow.module.css`。

### 每版动作

上游改布局时最容易冲突；按产品要求保留数值。

### 验证

`ui-layout` 的 `app-frame` 用例（宽度、折叠、抽屉）。

## 5.3 界面裁剪与文案

见 1.5 内网裁剪；文案走 locale 字典，中英文都在仓库里。

---

# 六、载体适配补丁（按功能）

| 功能 | 补丁位置 | 说明 | 每版动作 |
|---|---|---|---|
| 传输钩子 | `packages/client/connection/src/client/index.ts` | `openResource`/`openExternal`/`openDiff`，缺省回退页面内 | 跟随连接层接口 |
| 包资源枚举 | `packages/client/modules/src/index.ts` | webview 自己物化插件资源，有大小上限与错误边界 | 跟随模块图 |
| 菜单测量 | `ui-primitives/src/client/Menu.tsx`、`Menu.module.css`、`measure-menu-position.ts` | webview 没有 CSS anchor 定位，测量后定位 | 目录已迁移；坏才修 |
| 右键菜单按钮 | `ui-primitives/src/client/SplitAddButton.tsx`、`.module.css` | 受管页签的分裂按钮 | 坏才修 |
| Markdown 媒体 | `ui-primitives/src/client/markdown/render.tsx`、`MarkdownText.tsx`、`.module.css` | 只放行载体同源媒体 | 坏才修 |
| 受管页签 | `ui-agent-preset/**` | 见 3.2 | 跟随槽位 |
| 原生打开 | `ui-deliverables/**`、`ui-sidebar-right/src/client/index.ts`、`ui-chat/src/client/apply.ts`、`ui-settings-general/CurrentVersionRow.tsx` | 见 1.4 | 跟随 UI |
| 内联断言 | 7 个消费者文件 | 跨 realm 边界自校验，不合并成全局类型 | 保留 |
| 测试夹具 | `test-support/client-runtime/src/theme.ts` | `ThemeSnapshot` 新字段的默认值 | 跟字段 |

# 七、通用改进（可独立成补丁）

| 功能 | 位置 | 每版动作 |
|---|---|---|
| 整文件差分 | `packages/deliverables/workspace-changes/src/**` | 小补丁；上游实现即删除 |
| MCP 工具描述 | `packages/mcp/mcp-client/src/**` | 同上 |
| Windows 子进程诊断 | `subprocess-local/src/**`、`sandbox-local/src/index.ts`、`pwsh-sandbox/src/index.ts` | 同上 |
| LiveShare 端点分类 | `experimental/liveshare/src/endpoint-classification.ts` | 同上 |
| Cordis Service 名提示 | `extensions/cordis-host-runner/src/inspect-providers.ts` | 同上 |
| 新建草稿 `fresh: true` | `ui-workspace/src/client/navigation.ts` | 跟随导航逻辑 |

# 八、构建、工具与文档

| 文件 | 作用 |
|---|---|
| `tsconfig.base.json`、`tsconfig.client.json`、`tsconfig.host.json`、`pnpm-workspace.yaml`、`.gitignore` | 新包的路径、工程引用与目录 |
| `scripts/gen-tool-catalog.ts` | 工具目录生成器处理自有包 |
| `apps/vscode/scripts/check-divergence.mjs` | 台账闸门：未登记路径、超预算 |
| `apps/vscode/scripts/merge-rehearsal.mjs`、`merge-dryrun.mjs`、`merge-plan.mjs` | 上游合并预演、真实合并演练、逐路径计划 |
| `apps/vscode/scripts/package-vsix.mjs`、`package-release.mjs` | 打 VSIX 与发布包 |
| `docs/vscode/divergence-ledger.yml`、`DIVERGENCE_POLICY.md`、`MERGE_PLAN.md`、`READINESS_HANDOFF.md` | 台账、规则、计划、逐轮记录 |

# 九、维护清单

新增一块额外代码：

1. 在总览表加一行，并在对应功能节补「用户看到什么 / 实现 / 每版动作 / 验证 / 出口」。
2. 在 `divergence-ledger.yml` 登记路径与类别，否则 `check:divergence` 失败。
3. 加测试；没有测试的补丁在上游重构时会静默坏掉。

删除一块额外代码：

1. 本文与台账同时删除；若上游已实现同类能力，在出口一列写"已由上游覆盖"。

每版导入上游后：

1. `check:divergence` 看补丁有没有丢、有没有多。
2. 逐条核对「每版动作」；冲突集中的功能优先验证行为，不只验证编译。
3. 更新 [READINESS_HANDOFF.md](READINESS_HANDOFF.md)。

## 2026-12 两处改动的归类

- **主题跟随工作台**（global UI）：`packages/client/ui-theme/src/client/index.ts` 在 `system` 偏好下先读 VS Code 标注的 `vscode-dark`/`vscode-light`/`vscode-high-contrast`，取不到才回落到 `prefers-color-scheme`，并监听类名变化。属于「全局界面/行为」一类；上游若改成在 webview 注入主题变量，这段即可删除。
- **shell-guard 装配**（general capability + deploy）：守卫包本身是自有能力，`profile/vscode.patch.yml` 里那条 insert 属于部署组合；alpha.2 包没有这一行，alpha.3 起重装。每版导入后要确认这条 insert 还在，且 `shellTools` 仍覆盖当前使用的 shell 工具名。
