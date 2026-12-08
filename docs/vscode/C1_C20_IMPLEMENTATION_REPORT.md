# C1–C20 实现报告

> 当前状态（2026-11-18 更新）：本文构建、运行时与候选包相关段落已被后续工作取代。仓库现在可用合成构建标记 `DSH_CLIENT_COMMIT_HASH=0000000` 完成 `build:artifacts`（8/8）与 `build:check`（2/2）；`runtime:standalone` 已成功 staging 含随包 pnpm 与 Office payload 的运行时；候选 VSIX 为 `apps/vscode/dsh-vscode.vsix`（35,927 条目，SHA-256 `be03a474e28ec972ae655371073f468759d69f0aa23512f8a376830c3f6791b0`），解包在仓库外验证通过，packaged companion 在隔离 home、空 PATH、随包 Node 下启动成功。下文“没有生成新的 runtime 或 VSIX”“runtime:standalone 失败”等表述是当时记录，不再代表现状；逐轮证据见 [ROUND12](C1_C25_DEVELOPMENT_ROUND12.md)、[ROUND18](C1_C25_DEVELOPMENT_ROUND18.md)、[ROUND20](C1_C25_DEVELOPMENT_ROUND20.md)。

状态：2026-11-17（Asia/Shanghai）工作区实现记录。范围是 [INTRANET_PLUGIN_ECOSYSTEM_REVIEW.md](INTRANET_PLUGIN_ECOSYSTEM_REVIEW.md) 的 C1–C20；C21/C22 与后加的 C23–C25 不在本报告实现范围内，只在最后一节说明它们对 1–20 的影响。任务一 Office 验收保持关闭，小时级自动排查保持暂停。

结论：验收返工后 **18 项已处理**（含 C4、C5、C11、C19/C24、C20 的回退修复），**2 项按用户决定未做**（C9、C10）。已生成构建产物与候选 VSIX，并在解包产物上完成隔离启动；仍没有真实公司 API、GUI 点击或双窗口验收。

## 状态总表

| 编号 | 状态 | 一句话 |
| --- | --- | --- |
| C1 | 已完成，产物未验证 | pnpm 打进 runtime 并由 boot 注入；本地 runtime 准备因 Office payload 缺记录而失败 |
| C2 | 已完成 | 关闭公网 registry 探测 |
| C3 | 已完成 | 归档路径明确拒绝，指向 Plugins 页安装 |
| C4 | 已完成（有界） | 按 import 条件解析根导出；不是完整 Node exports 规范 |
| C5 | 已完成（返工） | 重启拒绝/回抛、pending 按 bundle 分离、失败保留；companion busy 需 Host 查询 |
| C6 | 已完成 | 原生选目录/归档接进现有安装流；依赖闭包不强制 |
| C7 | 已完成（源码） | 源码已改为只清 retired；剩余清单协调并入 C10 |
| C8 | 已完成 | 每个窗口独立 launch 目录 |
| C9 | 未做 | 用户决定本轮不做：多窗口共享存储归属 |
| C10 | 未做 | 用户决定本轮不做：跨窗口插件状态协调 |
| C11 | 已完成 | 结构化恢复事实 + 离线 `repairBundle` + Plugins 页 Repair 动作 |
| C12 | 已完成 | 二进制桥 + Blob URL + 客户端白名单修复；未构建、5 MiB 上限 |
| C13 | 已完成 | 空源即关闭公网详情；market 仓库回退仍可能外联 |
| C14 | 已完成 | 本地归档替换；安装自带包只在 UI 拒绝，依赖闭包只报告 |
| C15 | 已完成 | 公司路由默认 + 缺配置告警；无真实端点验证 |
| C16 | 已完成 | 清 key、按 provider 报密钥、URL 脱敏、重启提示 |
| C17 | 已完成 | 容量参数写入 provider patch；公司真实数值未知 |
| C18 | 已完成 | 发现请求按目标签名丢弃过期响应 |
| C19 | 已完成 | 归属按部署 route 身份；用户自建 provider 恢复可编辑（C24 已修） |
| C20 | 已完成 | 启动绑定工作区；首根变化给受控重绑提示；多根只用第一根并显示 |

汇总：已完成 18（C1–C8、C11–C20），未做 2（C9、C10）。

## 已完成项

### C1 包管理工具自带

做法：[boot.ts](../../apps/vscode/src/host/boot.ts) 新增 `findPackageTooling`，从安装根的 `node_modules/pnpm` 解析 pnpm（源码检出时回退到 workspace 根），解析不到就抛出可操作错误，不再回退 PATH；`ProfileContext.packageManager` 用随包 Node、pnpm 入口和只补 PATH 的包操作环境构造；[diagnostics.ts](../../apps/vscode/src/host/diagnostics.ts) 输出同一解析结果；[prepare-standalone-runtime.mjs](../../apps/vscode/scripts/prepare-standalone-runtime.mjs) 把仓库已装的 pnpm 复制进 runtime、校验版本并写入 `standalone-runtime.json`；[package-vsix.mjs](../../apps/vscode/scripts/package-vsix.mjs) 拒绝缺 pnpm 记录的 runtime。

验证：boot/diagnostics/runtime-layout 3 文件 37 测试通过；apps/vscode tsc 与两个脚本语法检查通过。

未完成：没有生成新的 runtime 或 VSIX。原因：`runtime:standalone` 在 Office payload 校验处失败，pnpm 已成功 staged，但 pnpm-deploy 闭包缺 `primary-runtime/runtime.json`，这是构建环境/打包输入问题，不是 C1 代码问题。后续：补齐带 Office payload 记录的 deploy 闭包，重跑 `runtime:standalone` 与 `build:artifacts`，再做无系统 pnpm 的安装冒烟。

### C2 关闭公网 registry 探测

做法：[vscode.patch.yml](../../apps/vscode/profile/vscode.patch.yml) 给 `ui-plugin-manager` 行加 `registryProbeEnabled: false`；确认该行由 base Web 组合挂载、配置键与 schema 匹配，全局默认不变。

验证：插件页 registry-probe 用例通过；overlay 内容由打包/配置检查覆盖。

未完成：无。后续：安装版打开安装对话框时确认无 npm/npmmirror 请求。

### C3 拒绝把归档当模块挂载

做法：[plugins.ts](../../apps/vscode/src/host/plugins.ts) 识别 `.tgz/.tar.gz/.tar/.zip` 并抛出可操作错误，指向 Plugins 页按 bundle 安装；模块注释改成“prepared module sources”；保留目录与文件入口解析。

验证：[plugins.spec.ts](../../apps/vscode/tests/plugins.spec.ts) 覆盖归档拒绝、目录/文件/文件 URL、既有用例；4 文件 26 测试通过。

未完成：无。后续：无。

### C4 ESM 根导出解析

做法：`plugins.ts` 的 `packageEntry`/`exportEntry` 支持字符串根、`.` 映射、条件对象（import/node/default）、嵌套条件、数组回退；找不到条目显式报错，不再静默回退 `index.js`；最终入口必须是存在的普通文件。没有新增依赖（`resolve.exports` 未链接进 apps/vscode）。

验证：plugins.spec 26 用例覆盖字符串、dot map、无 main 的条件根、嵌套未命中回退外层 default、显式 null、数组、缺目标、require-only 不兼容与非法 target；apps/vscode tsc 通过。

未完成：实现是有界的根入口解析，不支持子路径模式、pattern trailer、自引用等完整 Node 规范。原因：只覆盖本适配器的配置入口，完整实现应复用维护中的解析器而不是继续手写。后续：若出现真实插件需求，引入可解析的依赖并删除手写逻辑，而不是逐条加分支。

### C5 重启提示与生命周期

做法：`pendingRestart` 按 bundle 记录运行时启用态、保存启用态和待应用文件变化；页面常驻横幅列出待生效项与 Host 原因，开关往返只清开关差异，替换/安装记录保留；带类型的 `restartHost` 钩子复用 `dsh.restart`，失败时页面收到 `{ok:false}` 并保留横幅；`reasonStopProfile` 改为“关闭 → 重启 → 移除”；失败更新文案区分“清单已恢复”和“模块可用”。

验证：ui-plugin-manager 9 文件 374 测试、restart/chat-view 10 测试、apps/vscode 22 文件 168 测试通过。验收返工补了重启前 busy 拒绝（in-process Agent/终端/包操作）与失败回抛；companion 模式只能看到集成 DSH 终端，完整 busy 需 Host 活动查询。

未完成：没有安装版点击验证。后续：需要时增加 Host 活动查询，覆盖 companion 内的 turn/包操作。

### C6 本地插件原生导入

做法：新增 [local-path-picker.ts](../../apps/vscode/src/host/local-path-picker.ts)，通过 [chat-view.ts](../../apps/vscode/src/view/chat-view.ts) 的既有消息通道弹出 VS Code 原生对话框（文件/文件夹分开，非 `file:` scheme 拒绝）；[webview/main.ts](../../apps/vscode/src/webview/main.ts) 增加 `pickLocalBundlePath` 传输钩子；客户端新增 `local-bundle-path.ts`，Plugins 页增加“从文件夹安装/从归档安装”，选中路径填入现有 spec 并走既有 inspect/install；无钩子的页面隐藏入口。

验证：client 与 apps/vscode 相关套件通过；apps/vscode 21 文件 135 测试（C5 时点）与后续 22 文件 149 测试通过。

未完成：依赖闭包没有强制校验；“完整离线包”格式仍是 D3 的待定项，当前只保证“能把本地目录/归档交给现有安装器”。原因：需要先定 prepared 包格式与依赖清单，否则会把不完整包误标为可离线。后续：定义 prepared bundle 目录格式与依赖检查，补真实对话框点击。

### C7 保留用户 bundle 选择

做法：源码已把 `dropUnavailableBundles` 改为只清理显式 retired 的 bundle；本轮核对并保留该行为，不恢复旧实现。

验证：既有 boot 测试通过；没有重新运行其 owner 测试。

未完成：`boot.ts` 仍直接改写 profile 清单，未参与跨窗口写入协调。原因：这一步与 C9/C10 的数据归属绑定，单独加锁不能解决“另一进程用旧内存写回”的问题。后续：C10 落地时把清理与清单发布纳入同一协调机制。

### C8 每窗口启动目录隔离

做法：[host.ts](../../apps/vscode/src/host/host.ts) 每次激活分配 `<globalStorage>/launch/<uuid>`，`office/provider/plugins.patch.yml` 与 WebviewBridge 材料化目录都放进去；启动目录显式传给 companion（写 `vscode-shell.patch.yml`）；dispose 只删除自己那一级，并带“必须正好在 launch 根下一级”的校验；持久 profile、DSH_HOME、会话不动。评审补了 `companion-smoke.mjs` 与 `sandbox-smoke.mjs` 的 `launchDir` 参数。

验证：launch-directory/bridge/host-lifecycle 3 文件 10 测试通过；apps/vscode tsc 与脚本语法检查通过。

未完成：无。后续：C21/C22 的资源材料化应复用同一 launch 目录。

### C11 失败更新恢复

做法：失败或取消的安装重新读取 `package.json` 与 `pnpm-lock.yaml` 生成 `ChangeRecovery { filesRestored, modulesMayRemain, outcomeUnknown }`；工具文案按这些事实描述，不再说“nothing changed”。新增 `repairBundle(name)`：profile 锁内用随包 pnpm 执行 `install --offline --frozen-lockfile`，校验 lockfile 记录的版本后才报 `repaired`，失败按 `not-installed`/`unrecorded-version`/`offline-store`/`package-manager`/`version-mismatch` 分类并恢复清单。该方法已暴露为 `@Remote`；Plugins 页对“已声明但读不到或文件缺失”的 bundle 提供 Repair 动作，成功只声明文件恢复并把重启需求挂到既有横幅，失败按问题给可操作文案。

验证：tools 31、manager 179、operations 76、package-reload 27；ui-plugin-manager 394；插件管理包与 client/host 面 tsc、liveshare client 强制 tsc 均通过。

未完成：失败 toast 不渲染 pnpm 原始输出或日志路径；修复不证明模块可 import，需要重启后验证。后续：需要时在页面展开原始诊断，并在安装版做一次真实修复验收。

### C12 详情图片二进制传输

做法：[bridge.ts](../../apps/vscode/src/host/bridge.ts) 增加可选二进制回答（base64 + Content-Type + status，5 MiB 上限），文本回答不变；[companion-bridge.ts](../../apps/vscode/src/host/companion-bridge.ts) 透传二进制帧；[webview/main.ts](../../apps/vscode/src/webview/main.ts) 只对 `/api/plugin-manager/detail-file` 与 `/api/plugin-market/detail-file` 做解析，经 binary fetch 生成 Blob URL，按图片 AbortController 取消并在移除/`pagehide` 时 revoke。评审补了客户端白名单：[render.tsx](../../packages/client/ui-primitives/src/client/markdown/render.tsx) 现在接受“同一文档 origin + 两条详情路由”，否则 VS Code 的 `vscode-webview://` URL 会在渲染前被丢弃；[companion/main.ts](../../apps/vscode/src/companion/main.ts) 的帧类型补上 `binary`。

验证：apps/vscode 22 文件 149 测试、markdown 图片 14 测试通过；apps/vscode 与 ui-primitives tsc 通过。

未完成：没有构建后的 webview bundle 或安装版验证；二进制上限固定 5 MiB，与可配置的 `detailImageMaxBytes` 可能不一致；market 路由未实跑；失败图片仍回退 alt 文本，没有专门的本地化占位。后续：构建后做图片实跑，统一上限来源，补占位文案。

### C13 内网详情不外联

做法：`detailNpmFileSources` 在 plugin-manager 与 plugin-market 的 schema 去掉 `.min(1)`，空数组成为显式关闭；plugin-manager 的 `filesOf` 对未安装 bundle 在 `npmFiles` 之前返回新的 `{ status: 'unavailable' }`；[BundleDetailSection.tsx](../../packages/client/ui-plugin-manager/src/client/BundleDetailSection.tsx) 渲染本地化占位且不给 Retry；overlay 给 `plugin-manager` 设空源。

验证：bundle-detail/detail-remote/components/detail-store/registry-probe 5 文件 193 测试通过；三个包 tsc 通过。

未完成：plugin-market 的空源路径只回退到 repository；如果启用可选 market bundle，仍可能访问公网仓库（默认未挂载）。后续：为内网明确 repository 回退策略（禁用或白名单），并在启用 market 时复测。

### C14 本地文件式更新

做法：新增 [local-bundle.ts](../../packages/boot/plugin-manager/src/local-bundle.ts)（gzip+ustar、64 MiB 归档、4 MiB 清单、2 万条目上限）；`inspect` 增加 `preparedLocal`，对已安装的包名返回本地身份、版本与声明依赖；`installBundle` 拒绝替换带插件管理的包；客户端展示“旧 → 新 + 声明依赖”的替换面板，保留当前启用状态，用 no-HMR 分支覆盖安装。

验证：client 9 文件 360、manager 选中 447、combined 536 测试通过；manager/client/apps/vscode tsc 通过。

未完成：安装自带的非管理包被替换时只在 UI 拒绝，`installBundle` 本身不拦；依赖闭包只报告不解析；归档只认 gzip+ustar；没有真实公司包或重启后激活验证。后续：把“安装自带包”的所有权检查下沉到 operation，补依赖闭包校验与真实包验收。

### C15 公司优先入口

做法：[package.json](../../apps/vscode/package.json) 的 `dsh.providerMode` 默认改为 `openai-compatible`；激活时检查公司路由，缺 endpoint/model/key 时给一次警告并提供“打开设置/设 key/看日志”，明确不会回退公网 DeepSeek；公司路由的 profile 配置仍由 overlay 固定。

首次配置（验收返工补充）：新增 `DSH: Configure Company Endpoint`——预填 `dsh.llmBaseUrl`，可选密码输入，key 只写 SecretStorage；写 `dsh.llmBaseUrl` 与 `dsh.providerMode` 到全局设置，随后走 C5 受控重启并提示保存值/运行值差异。空 model 不再阻止启动：overlay 写入明确标记的 `dsh-unconfigured-model` 占位（模型 id 校验拒绝它，代码注释标明不可用于推理）。Webview 新增带校验的 `setProviderModel` 钩子，把模型写回全局 `dsh.llmModel`；Models 页对公司路由保持发现可用，候选上提供“Use this model”调用该钩子（不写 profile），保存后提示重启。

验证：provider/env/diagnostics/boot/settings 43 测试；公司 setup/provider/settings/chat-view 51；ui-settings-models 441；apps/vscode 与包 tsc 均 0。

未完成：没有真实公司网关或 GUI 运行，发现/401/密钥解析仍是 mock/代码证据。后续：用公司端点跑一次“未配置 → 配置 → 发现 → 选择 → 重启生效”。

### C16 凭据与配置生命周期

做法：新增 `DSH: Clear Private Endpoint API Key`（只删 `LLM_KEY_SECRET` 并提示托管凭据仍可能生效）；诊断只报告当前 provider 的 SecretStorage 状态并注明 managed/env 未检查；URL userinfo 直接拒绝并在日志/诊断中脱敏；配置变更订阅弹出“保存值 ≠ 运行值”的警告，只有点击才执行 `dsh.restart`，不自动重启。

验证：env/settings/provider/diagnostics 测试覆盖，43 测试通过。

未完成：companion 侧无法检查托管凭据的实际来源，只做了提示；没有真实 SecretStorage/key 轮换测试。后续：需要时由 host 暴露凭据来源，做一次真实 key 轮换验收。

### C17 公司模型描述

做法：新增可选设置 `dsh.llmContextWindow` 与 `dsh.llmMaxTokens`，在生成 provider patch 时写入 model 条目；未设置则省略、沿用适配器默认；非法值（0、负数、非整数）在 boot 时明确报错；README 写明默认 1,000,000/128,000。

验证：provider 测试覆盖写入、省略与拒绝；apps/vscode tsc 通过。

未完成：公司真实模型的容量与兼容性仍未知，没有网关实测。后续：拿到公司模型参数后填设置，做长上下文、工具调用与中断的网关验收。

### C18 模型发现草稿一致性

做法：[ModelListEditor.tsx](../../packages/client/ui-settings-models/src/client/ModelListEditor.tsx) 给每次发现请求绑定目标签名（settings 命名空间、provider、endpoint、protocol、key 的不可逆指纹）与递增请求号；过期、目标已变或编辑器已卸载的响应直接丢弃；目标变化清空 picker 并要求重新发现；其余候选去重、显式采纳、已调优行保留、先存 profile 后存 key 的重试路径不变。

验证：model-list-catalog/components 157 测试、整个 ui-settings-models 套件通过；包 tsc 通过。

未完成：没有安装版 UI 验证。后续：在 VSIX 里用公司网关做一次“A→B 切换 + 延迟响应”点击验证。

### C20 工作区绑定

做法：[host.ts](../../apps/vscode/src/host/host.ts) 在启动时解析并保存本次绑定的根（`binding`/`launchRoot`），`cwd`/`workspacePath`/诊断/打开文件都引用启动绑定，只在启动和监听器里读取 `workspaceFolders`；`onDidChangeWorkspaceFolders` 比较首根并给出受控重绑提示，重绑复用 C5 的 busy/重启路径，失败保留旧绑定并进入 failed；首根删除后拒绝依赖旧绑定的工作并提供恢复路径；多根仍只用第一根，状态栏与诊断显示当前根。评审补了两处消费者：[editor.ts](../../apps/vscode/src/host/editor.ts) 的相对路径改为优先按传入的绑定目录解析，[chat-view.ts](../../apps/vscode/src/view/chat-view.ts) 在 `workspacePath` 抛错时回 `open-result` 失败而不是只记日志。

验证：workspace/host-lifecycle/restart 3 文件 32 测试，加 editor/chat-view 5 文件 47 测试通过；apps/vscode tsc 通过。

未完成：没有安装版的多根/Remote 点击验证。后续：在 VSIX 里验证“首根变化 → 提示 → 受控重启 → 新绑定”与多根提示。

## 返工修复项（已修复）

### C19 唯一配置 owner

做法：部署层拥有 endpoint URL、服务的模型 id、模型 limits、凭据引用和默认 agent 模型；overlay 用 `agent-default-model` 固定默认模型，避免新 profile 落到 `deepseek-official/deepseek-flash`；configEditor 的拒绝逻辑保持不变。

归属（C24 修复后）：静态 overlay 不再设置任何锁定开关。生成的 provider overlay 把实际 `dsh.providerRoute` 作为 `deploymentOwnedRoute` 传给 `ui-settings-models`，ProviderEditor 只在“pi-ai 路由 + provider id 等于该 route”时把 endpoint/模型/limits 设为只读，并指向 `dsh.llmBaseUrl`、`dsh.llmModel`、`dsh.llmContextWindow`、`dsh.llmMaxTokens`。用户自建的 pi-ai 路由保持 Base URL 可编辑、显示自己的 user 层模型，发现/添加/删除/重排可用；DeepSeek 模式不产生该配置，因此不锁任何东西。

验证：ui-settings-models 13 文件 429 测试、apps/vscode provider+launch-directory 15 测试、包与扩展 tsc、i18n 与 README 配对检查均通过。剩余：构建产物未重建，聚合 client typecheck 仍指向旧声明，没有安装版验证。

## 未做项

### C9 多窗口共享存储归属

未做。原因：这是架构选择——每 workspace 独立 home，还是共享 owner 服务；两条路都要迁移已有数据或加发现/崩溃恢复，风险高于本轮范围。用户 2026-11-17 明确选择本轮不做。

后续：按推荐先做“每个 workspace 一个稳定 home”，写迁移说明（旧 home 的会话如何可见），再补两窗口读写验收；若产品要求跨 workspace 共享历史，则改选共享 owner 服务。

### C10 跨窗口插件状态协调

未做，依赖 C9 的所有权模型；此外还需要“已保存 vs 已激活”的跨窗口通知、破坏性维护前确认其他窗口已停止使用包。

原因：没有 C9 的数据归属就无法定义谁通知谁、谁可以删除包。

后续：C9 落地后，先做只读的“其他窗口需要重启”提示，再做破坏性维护的 busy/拒绝策略；不要自动重启其他窗口。

## 范围外但影响 1–20 的新发现

C24（高）：C19 的旧实现曾用全局开关误锁用户路由；本轮已按 route 身份修复，并由组件用例覆盖“用户路由可编辑、模型可见、可发现/添加”。证据：`.tmp/vscode-c24-review.log` 与 `.tmp/vscode-c24-review-result.json`（修复前）。

C25（中）：Webview 的 `requestFetch` 只从 `init` 取 method/headers/body/signal，插件用标准 `fetch(new Request(...))` 时会出现 PUT 变 POST、头/体丢失、已取消仍发请求。它属于 Webview 传输层，和 C12 的 binary 分支同一文件；修复需要归一化 `input` 与 `init` 并保留取消语义。

C23（中）：boot 前的 Node 候选检查用了错误候选（未传已选择的随包/配置 Node），系统 PATH 无 Node 时可能挡住有效运行时。它影响 C1 的启动链路，但不在 1–20 编号内。

C21/C22（未做，用户此前决定先不做）：companion 仍丢 `asset-result`/`upload-ack`/`upload-result`/`stream-uplink-ack` 四类帧；已安装包的图片/CSS 资源仍未映射进 Webview。C12 只解决了详情图片，不代表 C22 完成。

## 验证证据与边界

本轮实际运行的聚焦测试：host 适配器 26，包管理 payload 37，公司模型 43，启动目录 10，client 插件页 368，apps/vscode 149（22 文件），外联收口 193（5 文件），插件管理选中 536，ui-settings-models 427（13 文件），模型发现 157（2 文件），markdown 图片 14。各改动包的 tsc 均为 0；`verify-client-ui-i18n` 通过；`gen-config-catalog` 重新生成了中英文 config catalog。

边界一：全仓 `pnpm run typecheck` 的 host 聚合通过，client 编译失败在未改动的 [Deliverables.tsx](../../packages/client/ui-deliverables/src/client/Deliverables.tsx#L47)（`SessionId` 未 import），早于本轮，按规则没有修。

边界二：`runtime:standalone` 曾因 Office payload 缺 `primary-runtime/runtime.json` 失败；本轮修好准备输入后已完成，记录含 node 24.19.0、pnpm 11.28.5、Office payload digest，staged smoke 通过。

边界二（产物）：`build:artifacts` 8/8 通过（362 client artifacts）；`build:check` host 与 client 聚合均通过。因 checkout 无 `.git`，构建使用 `DSH_CLIENT_COMMIT_HASH=0000000` 合成标记，产物标注的提交不是真实提交。候选 VSIX 245 MB、sha256 `1f04c4c0da1dbe9c93d71bbb0e6d0d5f8f089a00e51052fdf4ec99c4c9588527`；解包后 `runtime/node.exe`、pnpm 入口、standalone 记录、`primary-runtime/runtime.json`、`lib/companion.cjs`、`lib/extension.cjs`、`dist` 与 overlay 均存在，解包产物上的 companion smoke 启动通过（68 assets、workspace 绑定、settings mutate）。

边界三：没有真实公司 API、SecretStorage 轮换、原生对话框、双窗口或安装后 GUI 运行；所有“完成”都只到源码与测试层。

边界四：后续 61 项复查自己的 69 文件批次是 1,158 通过、23 失败、3 跳过，失败包含真实 Git 超时、Windows 清理与符号链接 EPERM；不能把本报告的聚焦通过当成全仓全绿。

## 后续顺序建议

1. 先修 C24：把全局标志换成部署 route 身份，恢复用户自有 provider 的编辑与模型显示；这是本轮引入的回归。
2. 修 C25：归一化 `Request`/`init`，保留取消语义，补传输测试。
3. 修 C5 残留：restart 失败向调用方结算，pending 按 bundle 持久化，重启前加 busy 检查。
4. 补 C6/C14 的依赖闭包与 operation 层所有权拒绝，再做真实 prepared bundle 验收。
5. 决定并实施 C9/C10（推荐 workspace 独立 home），然后处理 C21/C22/C23。
6. 构建收尾：补齐 Office payload 记录 → `runtime:standalone` → `build:artifacts` → 安装后验收（公司端点、插件安装/重启、详情图片、双窗口）。
