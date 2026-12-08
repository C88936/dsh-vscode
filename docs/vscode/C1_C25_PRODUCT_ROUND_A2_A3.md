# 产品验收返工（A2/A3）：维护准入与共享模式能力接回

日期：2026-11-18（Asia/Shanghai）。对应 [产品验收复核](C1_C25_PRODUCT_ACCEPTANCE.md) 的两项：A2 安全重启与维护（C5、C10）、A3 共享模式能力补齐（C8、C9）。用户已授权先做这两项。A1 已由另一作者完成；本文的 A2 部分建立在同一维护门（`maintenance.ts`）上，未复制第二套实现。

## A2：维护入口先关准入，再检查已有工作

共享 Host 的 `host-shutdown` 现在是一条完整准入流程，而不是“读计数、等 50ms 再停”：

1. 若已有模块操作在运行，直接拒绝并说明；
2. `MaintenanceGate.acquire()` 先进入维护：`session/prompt` 从这一刻起被拒绝，模块操作排队；
3. 广播 `host-maintenance { active: true }` 给所有连接；
4. 在维护状态下重新读取活动：running turns / package operations / running terminals；忙则解除维护、广播 `active: false`、拒绝并列出计数与正在运行的会话 id（最多 5 个）；
5. 空闲则保持维护门，50ms 后停机；进程退出前释放门并删除自己拥有的生成文件。

内部调度不经过 Webview 传输，因此另加 `companion/admission.ts`：一个 Loader 插件在 `agent/pre-step` 返回 `{ kind: 'reject' }`，维护关闭期间的 turn 以 `blocked` 结束而不是启动；拒绝路径不会杀掉已在运行的 turn（停机前的活动检查会先拒绝）。

## A3：共享模式接回 VS Code 终端与编辑器，生成文件归 Host

- 共享 Host 在 boot 前安装 `installEditorBridge()` 与 `installShellProvider()`，并把 shell patch 合入 `extraOverlays`；此前只有单窗口 companion 路径安装它们。
- 编辑器/终端请求在 serve 模式不再写 stdout：Host 记录活动连接与终端请求的归属连接，`windowPort` 把 `open-file`/`terminal-run`/`terminal-cancel` 发给某个窗口连接，答案（`open-file-result`/`terminal-result`）从该连接回来并在 Host 内结算；无窗口可服务时立即以明确错误结算，不会挂起。
- `SharedHostBridge` 新增 `runInTerminal`/`openFile`，处理这三个帧、支持取消（AbortController），断开时中止未完成的终端命令。
- 生成文件所有权：共享 Host 的 launch 目录改为 `<storage>/shared-launch/<uuid>`，由抢到启动锁的窗口在 `start` 回调中创建并写 overlays；窗口的 `stop()` 不再删除它，Host 退出时删除自己的目录；启动失败只删自己刚建的那个目录（带路径校验）。

## 实际运行的检查

| 命令 | 结果 |
| --- | --- |
| apps/vscode `vitest` | 44 文件、357 测试通过 |
| apps/vscode `tsc --noEmit` | exit 0 |
| `tsdown` | 构建成功 |
| `smoke:shared-host` | PASS：双窗口独立应答、另一窗口关闭后存活、维护停机、Host 退出并删除自己的 launch 文件 |
| `smoke:shared-attach` | PASS：连接级资源、Host 活动、空闲退出、重连新 Host |
| `smoke:shared-plugin` | PASS：A 安装真实 prepared bundle、B 可见、双窗口同一待生效、A 关闭后保留、B 移除 |
| `package:standalone` + 解包 smoke | exit 0，35,939 条目，8 项标记/Office/随包 pnpm/companion smoke 通过 |

新候选：`apps/vscode/dsh-vscode.vsix`，257,391,569 字节，SHA-256 `6ec855f2fa73851ca836a1e3bf6a139df3c10c10f701d0d3978f14cdce5ae0ca`；含另一作者的 A1 工作区登记。构建仍用合成标记 `0000000`，不对应 Git 修订。

## 仍未验证

- 没有在安装版 VS Code 里跑一个真实 turn 来观察 shell 工具走 VS Code 终端、编辑器动作落到窗口；证据是单元/集成 spec 与双连接 smoke。
- “关闭发起窗口后运行中任务继续”只验证了文件所有权与连接存活，没有真实模型 turn 作为证据。
- A4/A5/A6/A7 未做；真实公司网关未验证。

## A4：同名替换的真实生效状态（2026-11-18 追加）

问题：`pendingRestartBundles()` 只比较 bundle 名称集合；同一已启用包替换文件、修复文件而不改变名称或开关时集合相同，页面重建后只能靠页面自己的记录，不能作为 Host 权威事实。

实现：

- `BundlePendingRestart` 增加可选 `change`（`installed`/`replaced`/`removed`）与 `runningVersion`、`savedVersion`、`runningRevision`、`savedRevision`。
- `PluginManager` 为本次 Host 进程维护 `pendingFileChanges`。install/replace/remove/repair 在操作**之前**捕获已加载状态（版本取自变更前快照，revision 用 `directoryContentDigest` 读已安装包目录），操作成功且 `restart-required` 时记录保存状态；失败、取消、HMR 已应用都不记录。
- `pendingRestartBundles()` 合并三类事实：选择差异、文件变更记录、以及运行版本与保存版本不同的情况（registry 升级）。记录只存在于本次 Host 进程：重启加载新文件后新 manager 从零开始。
- 客户端 `adoptHostPendingRestart()` 不再只采纳开关差异：Host 返回 `change` 时按文件变更（`file.change`）恢复，横幅显示“替换/安装/移除”，与页面自己记录的操作同形。
- 修复（repair）同样记录：repair 会重写文件而版本可能不变。

回归：

- `manager.spec.ts`：同名同版本替换返回 `change: 'replaced'`，running/saved revision 都存在且不同；失败或取消的替换不产生记录；“只改选择”仍按选择差异报告。
- `manager-store.client.spec.ts`：页面重建后从 Host 采纳 `replaced` 记录（选择没变也能显示）。
- `scripts/shared-plugin-smoke.ts` 扩展为真实端到端：A 安装 → B 可见；同名同版本替换后 C 看到 `change: 'replaced'` 与两代 revision；**重开的新页面**（新连接）看到同一事实；维护重启后待生效为空且替换后的 bundle 已加载；随后仍能删除。smoke 输出 PASS。

检查与退出码：

| 命令 | 结果 |
| --- | --- |
| plugin-manager `tsc --noEmit` | exit 0 |
| `ui-plugin-manager` client `tsc --noEmit` | exit 0 |
| plugin-manager + ui-plugin-manager 测试 | 26/27 文件通过；1 个失败为 `github-connection.spec.ts` 的 GitHub 5 秒超时（验收文档已记录的既有网络类失败） |
| apps/vscode 全量 | 45 文件、361 测试通过，exit 0 |
| `build:artifacts` | 8/8，exit 0 |
| `runtime:standalone` | 成功（此前 smoke 用的是旧 runtime，导致新 manager 代码未生效；重建后通过） |
| `smoke:shared-plugin` | PASS |
| `package:standalone` + 解包 smoke | exit 0，35,941 条目，8 项标记/Office/随包 pnpm/companion smoke 通过 |

候选：`apps/vscode/dsh-vscode.vsix`，257,444,913 字节，SHA-256 `428863f570d76b0e8edad7b09aeba4ee5abc8df7bde4097d38f49051bcabb1de`，包含 A1、A2、A3 与本次 A4。构建仍用合成标记 `0000000`，不对应 Git 修订。

尚未验证：安装版 GUI 里横幅的实际渲染只用 store 测试与 smoke 覆盖；repair 触发的待生效没有 smoke 用例；重启后“实际执行新代码”只验证了待生效清空与 bundle 已加载，没有真实模型 turn 调用新代码。

## A5：完整离线插件交付（2026-11-18 追加）

目标：空依赖缓存的机器从交付包直接安装、加载、替换、修复，且不访问 registry；缺依赖在破坏现有安装前报告具体缺项。

已实现：

- 格式：`dsh-prepared-bundle/v1` 增加**可选** `tarballs`：`{ name, version, file, integrity }`。旧 v1 记录仍然有效（无该字段即无 tarball）。读取时校验文件存在、单文件大小上限、sha512 与记录一致；任一不满足都进入 `closure.problems`，使 `offline` 变为 `not-proven` 并指明具体文件。
- 安装器：closure proven 且带 tarballs 时，把 tarball 导入 profile 自有的 `.dsh-store`（目录包直接读文件；归档包先解到临时目录），命令为 `pnpm store add --store-dir <store> <files...>`，随后用 `pnpm add <spec> --offline --store-dir <store>`；此时不再要求 profile 之前记录的 store 存在。记录承诺 tarball 但文件缺失/不匹配时，在 pnpm 运行前拒绝并列出缺项。`readPreparedBundleFile` 让归档内的 tarball 也能被取出。
- 离线修复：交付目录/归档在 profile 里记为 `link:`/`file:`，store 修复无法验证它们。`repairBundle` 现在识别这种记录，若记录的源仍可读取且证明同一包与完整离线闭包，就从交付包重新执行 prepared 安装（重新导入 tarball、离线安装、记录待生效）；源缺失或已变化时仍按原样拒绝，并命名该 specifier，不虚构版本。
- 发现并修复：liveshare 的 viewer endpoint 完整性表缺少 `pluginManager/pendingRestartBundles`，导致 client 编译失败（`Exclude<RemoteEndpoint, keyof table>` 非 never）；补上 `owner-only` 行后构建恢复 8/8。

真实证据（`scripts/offline-bundle-smoke.ts`，新增 `smoke:offline-bundle`）：用 runtime 的 pnpm 打包一个真实依赖 tarball，构造携带该 tarball 的 prepared bundle（lockfile 记录同名同版本与 integrity），启动真实共享 Host，目标是**新建的空 `.dsh-store`**；结果 PASS：

- 安装成功、closure proven、`.dsh-store` 被创建（tarball 已被导入）；
- 待生效出现；同名同版本替换被报告为 `replaced`；
- **repair 成功**：`status: repaired`，recorded/installed 版本均为 1.0.0，待生效记录为 `replaced`；
- 本地 mock registry 收到 **0** 个请求；
- 维护重启后 bundle 已加载并贡献自己的插件行（`include:offline-fixture-tools`）。

两条边界事实（已记录为设计取舍）：

1. 修复以“交付源仍存在”为前提：`link:`/`file:` 记录指向的目录或归档必须还在且闭包 proven；源被删除后 repair 仍会拒绝并命名该 specifier（部署上交付包应放在共享位置）。
2. 探针证明 `pnpm add name@version --offline` 在只导入 store 时失败 `ERR_PNPM_NO_OFFLINE_META`——纯 store 导入不足以按版本解析，因此没有采用“把 bundle 也导入 store 后按版本安装”的路线，而是复用交付源重装。

检查与退出码：

| 命令 | 结果 |
| --- | --- |
| plugin-manager `tsc --noEmit` | exit 0 |
| apps/vscode `tsc --noEmit` | exit 0 |
| `local-bundle.spec.ts` | 45 测试通过（新增 tarball 语义 5 项） |
| plugin-manager 全量 | **18 文件、508 通过、3 跳过**，exit 0 |
| `build:artifacts` | 8/8（171s），exit 0（含 liveshare 表修复） |
| `runtime:standalone` | 成功 |
| `smoke:offline-bundle` | **PASS**（空 store、零 registry、安装/替换/修复/重启/加载行） |
| `package:standalone` + 解包 smoke | exit 0，35,942 条目，8 项标记/Office/随包 pnpm/companion smoke 通过 |

候选：`apps/vscode/dsh-vscode.vsix`，257,456,663 字节，SHA-256 `bbbbc0de2bc580343a4ba5531bbc1fc8feb6aea021a12f6c100fb2152c3fba58`，包含 A1–A4 与完整 A5（tarball 交付、导入、空 store 安装、替换、从交付源修复）。构建仍用合成标记 `0000000`，不对应 Git 修订。

尚未验证：真实“此前没有任何 pnpm store”的机器（fixture 用新建空目录等价）；交付源被删除后的修复（按设计拒绝并命名 specifier）；重启后真实模型 turn 执行新代码（只验证 bundle 已加载并贡献插件行）。

## C9 跨窗口执行验证（A6，2026-11-18 追加）

目标：实时输出、不同会话并行、关闭发起窗口后继续、断线恢复，用本地 mock 网关在真实共享 Host 上取证。

实现：新增 `apps/vscode/scripts/shared-turn-smoke.ts` 与 `smoke:shared-turn`。它启动仓库的 Messages mock 网关（`startMockLlmServer`，`slow_success`，80ms/块，输出含 `END-OF-STREAM` 标记），用 runtime 启动真实共享 Host，窗口通过 `SharedHostBridge` 连接并调用 `session/create`、`session/selectModel`、`session/prompt`、`session/state`、`session/wait`，follow 走 `stream-open`。

结果 **PASS**：

- 窗口 A 创建会话、选择 `deepseek-official/deepseek-flash`、prompt 被接受；
- 窗口 B 在 turn **运行中**就收到增量项（不是结束后重放）；
- A 在流式输出中途关闭后，B 继续收到剩余输出直到 `END-OF-STREAM`，items 数在关闭后增长；
- 没有窗口时 turn 仍到达 idle；
- 两个会话同时 `running: true`，随后都 idle（不同会话并行）；
- 窗口 F 在流中关闭后，新窗口 D 接续收到剩余输出，且自身 seq 无重复（断线恢复）；
- 新窗口重放已完成的 turn，输出完整、seq 无重复。

协议发现（值得留给后续 smoke）：`stream-open` 的 payload 必须是 `{ args: … }`，传 `{ request: … }` 会得到 `Remote payload must contain exactly one plain-object args field`；`session/follow` 是长连接，不会自行结束，结束时需发 `stream-cancel`；`activate: true` 让 follow 激活会话并保持实时投递。

检查与退出码：

| 命令 | 结果 |
| --- | --- |
| `smoke:shared-turn` | **PASS**（上列 11 项检查） |
| apps/vscode `tsc --noEmit` | exit 0 |

未验证：安装版 VS Code 双窗口 DOM（沿用既有证据）；真实公司/DeepSeek 网关（本 smoke 用本地 mock，不声称真实网关）；网络层断线（本 smoke 验证的是 host 连接层断开与重连）。本轮只新增验证脚本，未改产品代码，A5 候选 `bbbbc0d…` 仍对应当前源码。

## C15 模型配置体验（A7，2026-11-18 追加）

目标：未配置模型时在用户发送前提示并引导获取/选择模型；共享 Host 下每个窗口展示实际生效的配置，而不是各自保存的配置。

实现：

- **Host 权威答案**：新增 `host-config` 控制帧与 `host-config-result`（`{ provider, model, configured }`），companion 从启动时的 `modelConfig` 回答；`SharedHostBridge.modelConfig()` 带超时、断线拒绝；`DshHost.modelConfig()` 在共享模式问 Host，单窗口模式按本窗口启动设置推导。`launchModelConfig()` 把 `deepseek` 模式报为 `deepseek-official`（不虚构模型名）、company 模式报 route/model，空白模型报 `configured: false`。
- **每窗口展示**：`DshChatView` 在 shell 渲染后更新状态栏：`DSH: company/<model>`、`DSH: deepseek-official`，未配置为 `DSH: no model configured`；本窗口保存的设置与 Host 不同时追加 `(this window differs)`，点击状态栏执行 `dsh.configureCompany`。
- **提前引导**：Host 未配置且本窗口尚未提示过时，弹一次警告“DSH has no company model selected yet. Fetch the available models and choose one.”，按钮执行同一命令（获取模型列表并选择），不会随每次刷新重复弹出。

- **提前引导获取与选择**：新增 `dsh.selectModel` 命令（命令面板与状态栏/警告的推荐动作）。它用已保存的 endpoint 与 SecretStorage 里的 key 请求 `<base>/models`（5 秒超时），接受 OpenAI 的 `data[].id` 或字符串数组，去重排序后 `showQuickPick`（当前模型标注 current），保存 `dsh.llmModel`，并提示“重启后生效”，可直接执行 `dsh.restart`；endpoint 未配置时先引导 `dsh.configureCompany`。列取失败会报出 endpoint 与具体原因（不可达、HTTP 状态、非 JSON、空列表）。
- **提示与刷新**：未配置警告现在有“Select a model”（首选）和“Configure company endpoint”两个动作；状态栏与视图标题（`webviewView.description`）显示同一文案。保存设置后 `onDidChangeConfiguration` 触发状态刷新，不必重开视图；共享 Host 仍显示旧配置并在同一文案后标注 `(this window differs)`，直到重启。

真实证据：

- `smoke:shared-turn` 的两个窗口都通过 `bridge.modelConfig()` 读到同一个 Host 配置（`qwen-max`），PASS。
- `chat-view.spec.ts`：配置就绪时状态栏与视图标题显示 `DSH: company/qwen-max` 且无警告；未配置时显示 `DSH: no model configured`，弹一次警告；“Select a model”动作执行 `dsh.selectModel`，“Configure company endpoint”动作执行 `dsh.configureCompany`。
- `model-select.spec.ts`：`/models` 解析、请求（含 Bearer key）、不可达/503/非 JSON/空列表报错、选择保存、取消不写、保存失败诊断。
- `shared-bridge.spec.ts` 用真实连接验证查询、答案与 dispose 拒绝；`shared-host-mode.spec.ts` 验证启动参数携带 `modelConfig`，且运行中 Host 的答案优先于本窗口设置。

检查与退出码：

| 命令 | 结果 |
| --- | --- |
| apps/vscode 全量 | **47 文件、380 测试通过**，exit 0 |
| apps/vscode `tsc --noEmit` | exit 0 |
| `smoke:shared-turn` | **PASS**（含两窗口读取同一 Host 模型配置） |
| `build:artifacts` | 8/8（204s），exit 0 |
| `runtime:standalone` | 成功 |
| `package:standalone` + 解包 smoke | exit 0，35,944 条目，8 项检查/companion smoke 通过 |

候选：`apps/vscode/dsh-vscode.vsix`，257,512,405 字节，SHA-256 `ea3ebe1c5a8beb0c2f8fa0efb3d666d0c1e4f6e781c4ad46b944abff12bbca74`，包含 A1–A7（含 `dsh.selectModel` 与每窗口状态栏/视图标题配置展示）。构建仍用合成标记 `0000000`，不对应 Git 修订。

未验证：安装版 GUI 里状态栏与警告的真实外观；真实公司网关的模型列表获取（本 smoke/测试用本地 mock 与假 Host）；多根工作区下不同窗口保存不同 deployment 设置的实机交叉验证（`configMismatch` 逻辑已有既有测试）。
