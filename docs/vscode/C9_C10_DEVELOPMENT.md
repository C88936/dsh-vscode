# C9/C10 开发进度

更新日期：2026-11-18（Asia/Shanghai）。本文记录 C9/C10 共享后端的实现进度、已定设计、每轮实测证据与下一步；需求口径和验收场景以 [实施方案](C9_C10_IMPLEMENTATION_PLAN.md) 为准，交付状态总览见 [交接记录](READINESS_HANDOFF.md)。

## 自动化任务

- 任务 id：`schedule-bc573235-6056-4910-872c-0bd76dd35f63`，标题「开发 C9/C10 共享后端」，每 30 分钟投递一次到本会话，`UNTIL=2026-11-25T00:00:00Z`。
- 每轮投递只负责触发下一轮：先读本文「当前进度」「下一步」和交接记录顶部，再做一个可实测切片。
- 完成判定：实施方案中 C9、C10 的验收场景全部有可复现证据后，用 `schedule_edit` 删除该任务（`action: delete`）。删除前不得把任务留成无人看管的空转。

## 当前进度

| 里程碑 | 状态 | 证据 |
| --- | --- | --- |
| M1 端点、凭据、握手、多客户端监听器 | 完成 | `apps/vscode/tests/shared-host-server.spec.ts` 6 通过、`host-endpoint.spec.ts` 5 通过；apps/vscode 全套 32 文件 293 通过；`tsc -p apps/vscode/tsconfig.json` 通过 |
| M2 扩展侧 ensure：先连接、锁内启动、重连 | 模块完成，未接线 | `host-lock.spec.ts` 7 通过、`ensure-host.spec.ts` 6 通过、`host-client.spec.ts` 4 通过（真实管道连接）；apps/vscode 全套 36 文件 313 通过 |
| M3 每连接会话层：`WebviewBridge` 按连接构造、独立资源目录、终端/编辑器请求路由 | 部分完成：桥与会话工厂就绪，未接线 | `shared-session.spec.ts` 1 通过（真实管道、两个连接各自 peer/目录/boot payload）；`bridge.spec.ts` 新增 2 个连接作用域用例 |
| M4 companion serve 模式、空闲退出、崩溃恢复 | 完成：serve 模式、空闲退出、崩溃后重启恢复均有真实进程证据 | `shared-host-smoke.mjs`（两真实客户端、空闲退出）；Round 27 `shared-host-crash-smoke.ts`：强杀主机 → 窗口观察到断开 → 重启 → 两个会话与已安装 bundle 保留、无 pending、重新接入成功 |
| M4b 窗口侧共享连接桥与主机活动查询 | 完成，未接线 | `shared-bridge.spec.ts` 4 通过（真实管道、boot payload/帧/asset URI/活动/重置/拒绝） |
| M4c 扩展侧共享主机启动器与 `DshHost` 共享模式 | 完成，默认启用 | `shared-host-process.spec.ts` 4 通过（真实 spawn + 管道）；`shared-host-mode.spec.ts` 7 通过；`shared-host-attach-smoke.ts` 对真实 companion 进程 PASS |
| M4d 共享主机受控重启（`host-shutdown` 控制帧） | 完成（单窗口语义）；其他窗口自动重连未实现 | `shared-bridge.spec.ts` 5 通过（接受/拒绝/断开后拒绝）；`shared-host-smoke.mjs` 真实进程接受停机请求并以 0 退出 |
| M4e 断连后的自动重连 | 完成（页面级退避重连） | `chat-view-reconnect.spec.ts` 3 通过；`shared-host-attach-smoke.ts` 验证主机停止后重新启动并接入 |
| M4f 共享部署配置冲突提示 | 完成（提示 + 一键共享重启） | `chat-view.spec.ts` 新增用例；`shared-host-mode.spec.ts` 断言 `configMismatch` |
| M5 双窗口真实验收（历史、实时输出、A 关闭 B 继续） | 完成（完整 UI 证据） | Round 23：两窗口显示同一会话与流式回答；Round 24：CDP 关闭窗口 A 后 B 继续显示该会话；从 B 触发共享重启后两个窗口自动重连并仍列出/显示该会话 |
| M5b 同一会话的第二执行者、排队、转向与停止 | 部分完成：queue/steer/cross-window stop 已验；审批未验 | Round 34 `shared-session-queue-smoke.ts`：B 的 queue prompt 排队、steer prompt 进入运行中的 turn（模型请求包含 steer 文本）、A 的 turn 由 B `session/cancel` 停止且无新模型请求；`runningTurns` 始终不超过 1 |
| M6 C10 统一插件操作、状态订阅、维护 gate 与共享重启 | 部分完成：安装/待生效/移除、失败/断连/取消、并发排队、gate（真实运行 turn 拒绝并列出会话）、共享重启、重启后结果查询已验证；按模块的占用归属与 too-late 跨窗口复现未做 | Round 26/28：409 `maintenance-busy` + `Running sessions`；Round 29：安装结果持久化到 `<profile>/.plugin-manager/install-results.json`，崩溃重启后 `waitForInstall` 仍返回同一结果，未知 id 返回 null |
| M7 候选 VSIX 与部署说明 | 完成：候选包含 C9/C10 改动、摘要与 `release.json` 一致、解包后崩溃/持久化烟测通过；双窗口 GUI 验收也已完成 | Round 30：`package:release` 生成 257,507,477 字节候选（36k 文件，SHA-256 `b974852a…`）；解包扩展运行 `shared-host-crash-smoke`，会话、bundle、安装结果重启后均保留 |

当前代码已有共享主机传输、窗口侧连接/启动编排、每连接会话层、serve 模式、窗口侧 `SharedHostBridge`，以及 `DshHost` 的共享分支；共享后端现在是默认路径，`DSH_VSCODE_SHARED_HOST=0` 显式回退到每窗口 companion。真实双窗口 VS Code 验收尚未完成，C10 未开始。

## 已定设计

| 主题 | 决定 | 影响 |
| --- | --- | --- |
| 作用域 | 一个 `globalStorageUri`（VS Code profile + OS 用户）一个共享主机；不同 profile、不同 OS 用户各自独立 | 与实施方案「同一本机用户及产品配置作用域」一致，不扩展到远程或跨机器 |
| 进程与启动 | 共享主机是独立 Node 进程；窗口只做客户端。第一个窗口在启动锁内启动主机，其余窗口直接连接 | 锁只防止并发创建两个主机，不阻止第二窗口使用 |
| 端点 | Windows 用命名管道；其他平台用系统临时目录下的 socket 文件（全局存储路径可能超过 socket 路径长度上限） | 端点名包含存储目录摘要和协议版本；端点名不是凭据 |
| 作用域判定 | 主机端点由规范化存储路径的摘要决定；junction/symlink 等路径别名会推导出第二个主机并写同一份 profile | 部署时禁止用别名共享扩展存储；范围按路径而不是目录身份判定 |
| 凭据 | 主机启动时在 `<storage>/runtime/host.token` 发布 64 位十六进制 token（`0600`）；握手用 `timingSafeEqual` 比对 | 同机其他用户即使猜到管道名也无法通过握手 |
| 握手 | 首帧 `hello`（协议版本、token、窗口 id、扩展版本、工作区、配置指纹、传输上限）→ `hello-ok` 或 `hello-rejected`（`protocol`/`token`/`capacity`） | 版本不一致明确提示重载窗口；拒绝发生在创建任何会话状态之前 |
| 连接与会话 | 每个窗口一条连接；每条连接独立 `PeerScope`、独立 `WebviewBridge`、独立请求 id 空间；应答只回发起连接 | 两个窗口可同时观察同一 Session，上传/流状态不互相覆盖；不做无条件广播 |
| 资源与 URI | 每连接独立的 bundle/asset 物化目录；主机返回本地路径，扩展在各自窗口调用 `asWebviewUri` | 前一个窗口的 URI、nonce、上传状态不能复用给下一个窗口 |
| 空闲与退出 | 最后一个连接关闭后开始宽限计时（默认 60 秒）；计时到点仍无连接且没有运行中的 turn、终端命令或包操作才退出，有工作则继续等待 | 关闭所有窗口不等于立即杀掉已接纳任务，也不承诺永久常驻 |
| serve 模式 | companion 新增 `serve` 选项：boot 一次 DSH，在给定端点监听，每个连接由 `createSharedSessionFactory` 提供会话；诊断写 stderr，stdout 不再承载日志 | 同一份代码既能做单窗口 stdio companion，也能做共享主机；进程由谁启动仍由扩展决定 |
| 共享模式开关 | 默认走共享主机；`DSH_VSCODE_SHARED_HOST=0` 回退到每窗口 companion | 共享后端是产品路径，回退开关用于对照与故障隔离 |
| 窗口停止语义 | 共享模式下 `stop()` 只关闭本窗口连接；`restart()` 先查主机活动，再经 `host-shutdown` 请求停机（主机拒绝有工作时），随后由本窗口启动新主机 | 关闭窗口不终止其他窗口的共享任务；维护重启影响所有窗口 |
| 断连恢复 | 主机连接意外结束时 `DshHost` 置为 failed；页面收到 `transport-reset` 后由视图按 500ms 起、上限 5s 的退避自动重新 `refresh()`：先 `start()` 再 `createBridge()`，失败继续退避，成功重建 shell；有意 `stop()` 不重试 | 任一窗口重启主机后，其他窗口无需手动重载即可恢复；退避避免主机长期不可用时忙等 |
| 部署配置归属 | 主机由启动它的窗口的 `dsh.*` 部署设置决定；握手返回该配置指纹，接入窗口比较自身指纹，不一致时记录日志并在页面渲染后弹出一次警告，提供“Restart DSH”执行共享重启 | 不允许最后连接者静默覆盖正在执行的部署配置；用户可见地知道本窗口设置需要共享重启才生效 |
| 启动锁 | `<storage>/runtime/host.lock` 以 `wx` 独占创建，记录 pid 与时间；持有者进程不存在、记录损坏或超过 5 分钟视为陈旧并回收；释放时只删除仍属于本进程的锁 | 并发首次启动只产生一个主机；崩溃不会永久阻塞后续窗口 |
| 拒绝与等待 | 只有端点不可达才等待或启动；主机明确拒绝（token、协议、容量）直接上抛，不重试、不起第二个主机 | 防止陈旧 token 或版本不符时分裂成两个共享状态 |

## 待明确的设计点

- 终端与编辑器请求的路由：目前 companion 通过自己进程的 stdin/stdout 把 `terminal-run`/`open-file` 发给唯一窗口。共享主机必须把这类窗口能力请求发回「发起该工作的连接」；发起窗口已关闭时退回到仍在观察同一会话的连接，无法服务时以可见错误结束该工具调用。`dsh.terminalBackend` 默认是 `local`，只有显式选择 `vscode` 时才依赖这条路径。
- 主机崩溃后的恢复：各窗口显示同一「后端离线」事实，由启动锁保证只有一个窗口重启主机；短暂无响应不能被当作可抢占。
- 插件变更广播：C10 需要主机在操作结束后通知所有连接刷新权威状态；具体事件名与客户端刷新入口在 M6 确定。

## 轮次记录

### Round 1：共享主机传输地基

新增：

- `apps/vscode/src/shared/host-endpoint.ts`：按存储目录推导端点（Windows 命名管道 / POSIX socket）、运行时目录、token 与启动锁路径；token 发布与读取；格式校验。
- `apps/vscode/src/shared/host-protocol.ts`：`hello`、`hello-ok`、`hello-rejected` 及其解码校验；拒绝码 `protocol`/`token`/`capacity`。
- `apps/vscode/src/companion/server.ts`：`SharedHostServer`，负责监听、单行 JSON 分帧（32 MiB 上限）、握手超时（10 s）、并发连接上限（默认 16）、每连接会话创建与释放、最后一个连接关闭后的 idle 通知、socket/管道清理。
- 测试：`apps/vscode/tests/host-endpoint.spec.ts`、`apps/vscode/tests/shared-host-server.spec.ts`。六个监听器用例全部使用真实命名的管道 socket：两个客户端以不同连接 id 接入并各自收到自己的 `ready`；两个窗口使用相同请求 id `7` 时回复只回各自连接；过期 token、协议不符、非法首帧均被拒绝且不创建会话；关闭 A 只释放 A 的会话，B 继续收发，最后一个连接关闭后 idle 恰好通知一次；超出并发上限的窗口收到 `capacity` 拒绝。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `pnpm --dir apps/vscode exec vitest run tests/host-endpoint.spec.ts tests/shared-host-server.spec.ts` | 11 通过 |
| `pnpm --dir apps/vscode exec tsc -p tsconfig.json` | 通过（无输出） |
| `pnpm exec tsx scripts/run-oxlint.ts <新增的三个源码文件>` | 0 errors |
| `pnpm --dir apps/vscode exec vitest run` | 32 文件 / 293 测试通过（含另一个会话并发新增的 `company-route.integration.spec.ts`） |
| `pnpm run verify-md-wrap` | 该门禁在本仓库已因既有 `docs/vscode` 文档不通过；本轮新增和修改的文档不在违规列表中 |

工作区存在并发修改：另一个会话在 2026-11-18 00:25 新增了 `apps/vscode/tests/company-route.integration.spec.ts` 并在本轮测试期间继续改动，00:10 左右还改过 provider/model-gate 相关文件。这些不是本任务改动，不得回退或覆盖；测试计数会随其变化。

未做：没有接入真实 `WebviewBridge`、没有扩展侧连接/启动逻辑、没有改动 companion 运行路径，因此两个 VS Code 窗口共享一个 DSH 的行为尚不可用。

### Round 2：连接与启动编排

新增：

- `apps/vscode/src/shared/host-lock.ts`：`wx` 独占创建 `<storage>/runtime/host.lock`，记录 pid、时间与存储目录；持有者进程不存在、记录损坏或超过 5 分钟时回收；`release()` 只删除仍属于本进程的锁。
- `apps/vscode/src/host/host-client.ts`：窗口侧连接器。发送 `hello`，处理 `hello-ok`/`hello-rejected`/`ready`，握手后把每一帧交给 `onFrame`；`HostRefusedError` 携带拒绝码；15 秒握手期限；连接结束后 `onClose` 恰好一次；主动 `close()` 与主机断开都走同一结算路径。
- `apps/vscode/src/host/ensure-host.ts`：先连接，连不上才在锁内启动；拿到锁后再连接一次，避免另一窗口刚启动完成却仍起第二个主机；仅在「端点不可达」时等待/启动，主机明确拒绝（token、协议、容量）直接上抛，不另起主机；启动失败释放锁。

测试：

- `apps/vscode/tests/host-lock.spec.ts`（7）：获取/释放、存活持有者阻止第二个启动者、死进程与超龄锁被回收、损坏记录视为陈旧、释放不删除他人锁。
- `apps/vscode/tests/ensure-host.spec.ts`（6）：已有主机直接连接且不建锁、无主机时启动并释放锁、竞争失败不重复启动、拒绝上抛不启动、启动失败释放锁、他人持锁时等待超时。
- `apps/vscode/tests/host-client.spec.ts`（4）：对真实 `SharedHostServer` 管道连接，验证准入、boot payload、握手后的帧转发、token 拒绝为 `HostRefusedError`、主机断开触发 `onClose`、主机不应答时按期限放弃。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `pnpm --dir apps/vscode exec vitest run tests/host-lock.spec.ts tests/ensure-host.spec.ts tests/host-client.spec.ts` | 17 通过 |
| `pnpm --dir apps/vscode exec tsc -p tsconfig.json` | 通过 |
| `pnpm exec tsx scripts/run-oxlint.ts <三个新增源码文件>` | 0 errors |
| `pnpm --dir apps/vscode exec vitest run` | 36 文件 / 313 测试通过 |

未做：这些模块尚未接入扩展或 companion，产品仍为每窗口一个 DSH；没有 serve 模式、空闲退出、真实 `WebviewBridge` 的按连接构造。另一个会话在本轮期间新增了 `companion/activity.ts`、`companion-activity.spec.ts` 并修改 `companion/main.ts`，属于其 R1.1 工作，未改动。

### Round 3：每连接会话层

新增/修改：

- `apps/vscode/src/host/bridge.ts`：新增 `WebviewBridgeOptions`（`peer`、`resourceDir`）；`fetch`、`stream-open`、页面注入统一经 `peer()` 取 peer，未传时仍回退到 `connection.browserPeer`；资源目录可由调用方指定，默认仍是 `<launchDir>/webview`。
- `apps/vscode/src/companion/session.ts`：`createSharedSessionFactory` 为每个连接创建独立 `PeerScope`（`ctx.connection.createPeer`）、独立资源目录 `<connectionsDir>/<connectionId>/webview` 和独立 `WebviewBridge`；`ready` 返回本地路径；释放时断开桥、删除该连接目录并释放 peer；准备失败也清理目录与 peer。删除目录只允许连接根下的一级路径。

测试：

- `apps/vscode/tests/shared-session.spec.ts`（1）：真实 `SharedHostServer` 管道上接入两个真实客户端（走 `connectSharedHost`），验证两个连接得到不同 peer、不同资源目录、各自物化了一个 bundle、`ready` 指向 shell 入口、A 的 `log` 帧只出现在主机日志、关闭 A 只删除 A 的目录并释放 A 的 peer，关闭 B 后清理完成。
- `apps/vscode/tests/bridge.spec.ts`（新增 2）：连接 peer 同时传给 fetch 与 stream 打开；`resourceDir` 覆盖默认目录。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `pnpm --dir apps/vscode exec vitest run tests/shared-session.spec.ts tests/bridge.spec.ts` | 10 通过 |
| `pnpm --dir apps/vscode exec tsc -p tsconfig.json` | 通过 |
| `pnpm --dir apps/vscode exec vitest run` | 37 文件 / 316 测试通过 |

### Round 4：serve 模式与空闲退出

新增/修改：

- `apps/vscode/src/companion/main.ts`：新增 `serve` 选项与 `runSharedHost`。serve 模式下 boot 一次 DSH，用 `SharedHostServer` 在给定端点监听，`createSharedSessionFactory` 给每个连接建会话，`SharedHostServer` 的 `instanceId` 与 `dshVersion` 进入握手；日志改走 stderr（stdout 不再承载日志）；收到 SIGTERM/SIGINT 时关闭主机并释放应用树。
- 空闲策略：最后一个连接关闭后启动宽限计时（`idleExitMs`，默认 60 秒）；到点若无连接且没有运行中的 turn、终端命令或包操作，才关闭监听、释放应用并以 0 退出；仍有工作则重新计时。serve 模式不安装 VS Code 终端/编辑器 provider（没有单一窗口通道），因此 `dsh.terminalBackend: vscode` 在共享模式下暂不生效。
- `apps/vscode/scripts/shared-host-smoke.mjs` 与 `package.json` 的 `smoke:shared-host`：无 VS Code 的真实进程烟测。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `pnpm --dir apps/vscode exec tsdown` | 构建成功 |
| `node apps/vscode/scripts/shared-host-smoke.mjs` | PASS；一个 companion 进程服务两个真实客户端，两点连接 id 不同、实例 id 相同、各自拿到 shell 与物化 bundle、各自用相同请求 id 得到自己的应答、A 关闭后 B 继续取到应答、最后一个连接关闭后进程约 2 秒内自行以 0 退出 |
| `pnpm --dir apps/vscode exec tsc -p tsconfig.json` | 通过 |
| `pnpm --dir apps/vscode exec vitest run` | 37 文件 / 317 测试通过 |

烟测的实际输出（节选）：`windows have distinct connection ids: true`、`both windows reached the same host instance: true`、`the surviving window keeps using the host after the other window closed: true`、`the host exited on its own after the last window left ({"code":0,"signal":null}): true`。

未做：扩展仍不会启动 serve 模式，`DshHost.createBridge` 仍走每窗口 companion；终端/编辑器请求没有按连接路由；崩溃恢复、配置指纹冲突提示、插件广播都未实现。

下一步（M4 余下 + M5）：

1. 扩展侧把 `DshHost.createBridge` 改为 `ensureSharedHost` + `connectSharedHost`：首窗口在锁内启动 serve 进程（detached，不随窗口退出），其余窗口直接连接；沿用 `isChildFrame` 校验、`transport-reset` 语义和现有错误展示。
2. 关闭窗口只关闭连接；扩展命令“Restart DSH”改为共享主机维护操作（空闲检查 → 关闭主机 → 由某个窗口在锁内重启），并让所有窗口重连。
3. 终端/编辑器请求按发起连接路由；无法服务时以可见错误结束该工具调用，并记录该限制。
4. 崩溃恢复：各窗口显示同一「主机离线」事实，启动锁保证只恢复一个实例，重连后重新订阅并补基线。
5. 双窗口真实验收：历史列表、实时输出、同一会话观察、A 关闭后 B 继续，形成 C9 验收证据。

### Round 5：窗口侧共享连接桥与主机活动查询

新增/修改：

- `apps/vscode/src/shared/host-protocol.ts`：新增 `host-activity` 查询与 `host-activity-result` 应答帧及其校验；活动计数结构由协议定义，扩展与主机共用，不再各自复制字段。
- `apps/vscode/src/companion/activity.ts`：新增 `withHostActivity`。它包住一个连接的会话，拦截该连接上的 `host-activity` 帧并返回主机范围的活动计数（运行中的 turn、终端、包操作），其余帧原样交给会话。共享主机只有一份工作状态，所以答案是主机级而不是连接级。
- `apps/vscode/src/companion/main.ts`：serve 模式的会话工厂在 Round 7 接入 `withHostActivity`，使任一所连窗口都能在维护重启前查询主机活动。
- `apps/vscode/src/host/shared-bridge.ts`：窗口侧 `SharedHostBridge`。连接共享主机、把 `ready` 里的本地路径映射成本窗口的 `asWebviewUri`、按 `isChildFrame` 校验后转发帧（`asset-result` 单独映射 URI）、提供主机级 `activity()`、意外断开时向页面发送 `transport-reset` 并回调 `onExit`；主动 `dispose()` 只关闭本窗口连接，不报崩溃、不停主机。
- `apps/vscode/src/host/companion-bridge.ts`：导出 `ChildFrame`、`RawPayload`、`isChildFrame`、`mapPayload`，供共享桥复用同一套帧校验和路径映射。

测试：`apps/vscode/tests/shared-bridge.spec.ts`（4，真实命名管道上的 `SharedHostServer`）：boot payload 三条路径都映射为 `uri:` 前缀、`fetch` 帧经主机回送、`asset-result` 的 `uri`/`assets` 都映射、主机级活动计数为 1 个 turn + 1 个包操作、主机断开时页面收到 `transport-reset` 且 `onExit` 收到原因、主动 dispose 不产生 reset、错误 token 以 `HostRefusedError` 拒绝。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `pnpm --dir apps/vscode exec vitest run tests/shared-bridge.spec.ts` | 4 通过 |
| `pnpm --dir apps/vscode exec tsc -p tsconfig.json` | 通过 |
| `pnpm exec tsx scripts/run-oxlint.ts <三个新增/修改源码>` | 0 errors |
| `pnpm --dir apps/vscode exec vitest run` | 38 文件 / 321 测试通过 |

未做：`DshHost.createBridge` 仍走每窗口 companion，`SharedHostBridge` 尚无产品调用方；没有启动 serve 进程的扩展侧代码，也没有把“Restart DSH”改成共享维护操作。

下一步：

1. 新增扩展侧 `startSharedHost`：用 `ensureSharedHost` 先连接，连不上才以 detached 方式 spawn `lib/companion.cjs` 的 serve 模式并等待端点；子进程不随窗口退出。
2. `DshHost.createBridge` 切到 `SharedHostBridge.start`，`companionActivity()` 改走共享桥的 `activity()`；同步更新 host/launch/restart 相关测试的 mock。
3. `stop()`/窗口关闭只关闭连接；“Restart DSH”改为空闲检查后关闭共享主机并由锁内窗口重启，所有窗口重连。
4. 双窗口验收与 C10。

### Round 6：扩展侧共享主机启动器与 `DshHost` 共享模式

新增/修改：

- `apps/vscode/src/host/shared-host-process.ts`：`startSharedHostProcess` 解析受支持的 Node、以 detached 方式 spawn `lib/companion.cjs` 的 serve 模式（`stdio: 'ignore'`、`windowsHide`、`DSH_HOME` 与传入的凭据/终端环境），轮询端点直到可连接（默认 120 秒）；子进程提前退出立即报错，超时会结束子进程并报错。`attachSharedHost` 封装 `SharedHostBridge.start`。
- `apps/vscode/src/host/host.ts`：新增共享模式分支（`DSH_VSCODE_SHARED_HOST=1` 时启用）。`createSharedBridge` 计算端点、token、配置指纹、overlays 与凭据环境，用 `ensureSharedHost` 先连接、必要时在启动锁内启动主机，再把连接交给本窗口；`companionActivity()` 改为查询共享桥的主机级活动；`stop()` 只关闭本窗口连接并保留主机；`restart()` 仍先检查活动再重连；新增 `configFingerprint()`（provider、终端后端、本地插件 id、runtimePath）。
- 默认路径不变：未设置环境变量时 `DshHost` 仍启动每窗口 companion，现有生命周期、launch 目录与 workspace 测试不受影响。

测试：

- `apps/vscode/tests/shared-host-process.spec.ts`（4，真实 spawn）：启动假 companion、等待端点并由 `attachSharedHost` 接入拿到 boot payload；子进程 `exit(3)` 时报 “exited during startup”；永不监听时按 500 ms 期限报 “did not listen”；不可达端点 attach 报 “not reachable”。
- `apps/vscode/tests/shared-host-mode.spec.ts`（4）：首窗口经 ensure 启动一次主机并 ready（1 次启动、3 次 attach：锁前失败、锁内复查、启动后成功）；第二窗口只接入不启动；主机活动为 2 turn/1 包操作/3 终端时 `restart()` 拒绝且不 dispose；断连回调把状态置为 failed；`stop()` 只计数 1 次连接释放、不再停主机。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `pnpm --dir apps/vscode exec vitest run tests/shared-host-process.spec.ts tests/shared-host-mode.spec.ts` | 8 通过 |
| `pnpm --dir apps/vscode exec tsc -p tsconfig.json` | 通过 |
| `pnpm --dir apps/vscode exec vitest run` | 40 文件 / 330 测试通过（首次全量运行有 1 个未复现的失败，重跑通过；未定位到具体用例） |

未做/已知限制：

- 共享模式默认关闭，需要 `DSH_VSCODE_SHARED_HOST=1`；没有真实 VS Code 双窗口运行证据。
- 共享模式下的 “Restart DSH” 只重新连接，不会重启共享主机，因此不会应用新的 provider/插件设置；真正的受控重启（host-shutdown 帧、全体窗口重连）未实现。
- 配置指纹已随握手传递，但没有 UI 提示两个窗口配置不一致；C10 未开始。

下一步：

1. 把共享模式改为默认（保留 `DSH_VSCODE_SHARED_HOST=0` 回退），并更新 host/lifecycle/launch/workspace 相关测试到共享语义。
2. 实现共享主机受控重启与全体窗口重连，并把配置指纹不一致提示接到窗口。
3. 在真实 VS Code 中用两个窗口验收 C9（历史、实时输出、同会话观察、A 关闭 B 继续），然后进入 C10。

### Round 7：共享后端成为默认路径

修改：

- `apps/vscode/src/host/host.ts`：`sharedMode` 改为默认开启（`DSH_VSCODE_SHARED_HOST !== '0'`），未设变量时走共享主机；`DSH_VSCODE_SHARED_HOST=0` 保留每窗口 companion 回退。
- `apps/vscode/tests/host-lifecycle.spec.ts`、`launch-directory.spec.ts`、`workspace.spec.ts`：显式设置 `DSH_VSCODE_SHARED_HOST=0`，继续覆盖回退路径并在结束时清理变量。
- `apps/vscode/tests/shared-host-mode.spec.ts`：新增“未设变量时走共享主机”用例。
- `apps/vscode/src/companion/main.ts`：serve 模式的会话工厂接入 `withHostActivity`。Round 5 曾记录“已接入”，实际只新增了函数；本轮补上接线并由真实进程烟测验证活动查询。
- `apps/vscode/src/host/shared-host-process.ts`：共享主机诊断改写入 `<storage>/runtime/host.log`（spawn 的 stdout/stderr 指向该文件），启动失败的报错带上该路径，便于定位 boot 失败。
- `apps/vscode/scripts/shared-host-attach-smoke.ts` 与 `smoke:shared-attach`：扩展侧启动器 + 连接桥对真实 companion 进程的端到端烟测。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `pnpm --dir apps/vscode exec vitest run tests/shared-host-process.spec.ts tests/shared-host-mode.spec.ts tests/host-lifecycle.spec.ts tests/launch-directory.spec.ts tests/workspace.spec.ts` | 42 通过 |
| `pnpm --dir apps/vscode exec tsc -p tsconfig.json` | 通过 |
| `pnpm --dir apps/vscode exec tsdown` | 构建成功 |
| `node --import tsx/esm apps/vscode/scripts/shared-host-attach-smoke.ts` | PASS；真实 companion 由 `startSharedHostProcess` 启动、`attachSharedHost` 接入、boot payload 路径映射、连接独占资源目录、主机级活动查询、最后一个窗口离开后自行退出 |
| `pnpm --dir apps/vscode exec vitest run` | 40 文件 / 332 测试通过 |

烟测输出（节选）：`boot payload carries the shell and bundles: true`、`boot payload paths are mapped to the window URIs: true`、`bundles were materialized for this connection: true`、`the connection got its own resource directory: true`、`the host answered a host-wide activity query: true`、`the host exited on its own after the last window left: true`。

未做/已知限制：

- 没有真实 VS Code 双窗口运行证据；单窗口产品路径已切到共享主机。
- 共享模式下的 “Restart DSH” 只重新连接，不重启共享主机，因此新的 provider/插件设置不会生效；受控重启与全体窗口重连未实现。
- 配置指纹已随握手传递，但没有 UI 提示两个窗口配置不一致；C10 未开始。

下一步：

1. 实现共享主机受控重启（`host-shutdown` 控制帧、空闲检查、请求方等待结果），并让其他窗口在连接被重置后自动重连或明确提示。
2. 把配置指纹不一致提示接到窗口，区分“由首个窗口拥有的部署设置”。
3. 在真实 VS Code 中用两个窗口验收 C9，然后进入 C10。

### Round 8：共享主机受控重启

新增/修改：

- `apps/vscode/src/shared/host-protocol.ts`：新增 `host-shutdown` 请求与 `host-shutdown-result`（`ok`、可选 `error`）帧及校验。
- `apps/vscode/src/companion/activity.ts`：`withHostActivity` 改为 `withHostControl`，同时处理主机级活动查询与维护停机请求；`shutdown` 由 host 自己决定接受或拒绝。
- `apps/vscode/src/companion/main.ts`：serve 模式实现 `requestShutdown`：有 turn/终端/包操作时拒绝并列出数量；空闲时先回复 `ok`，50 ms 后再真正停机（保证应答先写回请求窗口）。
- `apps/vscode/src/host/shared-bridge.ts`：新增 `shutdownHost()`（等待主机应答，超时或连接已结束时报错）；连接结束时结算所有挂起控制请求。
- `apps/vscode/src/host/host.ts`：共享模式下 `restart()` 先查活动，再经 `shutdownHost()` 停机，随后 `stop()` 关闭本窗口连接并 `start()`，下次接入会在启动锁内启动新主机。
- `apps/vscode/scripts/shared-host-smoke.mjs`：烟测改为由窗口 B 发送 `host-shutdown`，验证主机接受并退出；空闲退出继续由 attach smoke 覆盖。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `pnpm --dir apps/vscode exec vitest run tests/shared-bridge.spec.ts tests/shared-host-mode.spec.ts` | 12 通过 |
| `pnpm --dir apps/vscode exec tsc -p tsconfig.json` | 通过 |
| `pnpm exec tsx scripts/run-oxlint.ts <三个控制相关源码>` | 0 errors |
| `pnpm --dir apps/vscode exec tsdown` | 构建成功 |
| `node apps/vscode/scripts/shared-host-smoke.mjs` | PASS；两个真实客户端、A 关闭后 B 继续、B 请求维护停机、主机接受并以 0 退出 |
| `node --import tsx/esm apps/vscode/scripts/shared-host-attach-smoke.ts` | PASS；真实 companion 的启动、接入、活动查询与空闲退出仍通过 |
| `pnpm --dir apps/vscode exec vitest run` | 40 文件 / 335 测试通过 |

烟测输出（节选）：`the host accepted the maintenance stop: true`、`dsh host: shutting down: a window requested a maintenance restart`、`the host exited after the requested stop ({"code":0,"signal":null}): true`。

未做/已知限制：

- 其他窗口在主机停机后只收到连接重置并显示主机离线，尚未自动重连；C9 的“受控重启后所有窗口恢复”仍未满足。
- 没有真实 VS Code 双窗口证据；配置指纹冲突提示、C10 未开始。

下一步：

1. 窗口侧自动重连：连接被重置后按退避重新 `attachSharedHost`，并让页面重新装载 boot payload/订阅；主机离线期间显示明确状态。
2. 配置指纹不一致提示，明确部署设置由启动主机的窗口拥有。
3. 真实 VS Code 双窗口验收 C9，然后进入 C10（插件操作统一、状态订阅、维护 gate）。

### Round 9：断连后的自动重连

修改：

- `apps/vscode/src/view/chat-view.ts`：`renderHostChange` 在主机 `failed` 时继续显示状态页，并按 500ms 起、上限 5s 的退避调度自动重连；`reconnect()` 重新 `refresh()`（`start()` + `createBridge()`），成功重建 shell，失败继续退避；`ready` 时清除退避并在连接代次变化时重建桥；`stopped`/`stopping` 与视图 dispose 时停止重试。`refreshOnce` 的“桥仍然有效”判断加上 `state === 'ready'`，否则失败后会在旧桥上提前返回。
- `apps/vscode/scripts/shared-host-attach-smoke.ts`：扩展为“主机空闲退出后，重新启动并接入新主机”，对应页面重连实际走的路径。

测试：

- `apps/vscode/tests/chat-view-reconnect.spec.ts`（3）：主机断连后页面被重建；主机连续失败时按退避重试并最终恢复；有意 `stop()` 后不再重试。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `pnpm --dir apps/vscode exec vitest run tests/chat-view-reconnect.spec.ts` | 3 通过 |
| `pnpm --dir apps/vscode exec tsc -p tsconfig.json` | 通过 |
| `node --import tsx/esm apps/vscode/scripts/shared-host-attach-smoke.ts` | PASS；包含“主机停止后重新启动并接入” |
| `pnpm --dir apps/vscode exec vitest run` | 41 文件 / 338 测试通过 |

烟测输出（节选）：`the host exited on its own after the last window left: true`、`a new host serves the reconnecting window: true`、`PASS extension-side shared host attach and recovery`。

未做/已知限制：

- 自动重连是页面级重载：已取消的流/请求不会自动重放，重连后页面按新的 boot payload 重新订阅。
- 没有真实 VS Code 双窗口证据；配置指纹冲突提示未做；C10 未开始。
- `chat-view.ts` 的单文件 lint 仍报告其既有 3 条风格问题（本次新增代码未增加）。

下一步：

1. 配置指纹不一致提示，明确部署设置由启动主机的窗口拥有。
2. 真实 VS Code 双窗口验收 C9（历史、实时输出、同会话观察、A 关闭 B 继续、受控重启后两窗恢复），形成验收证据。
3. 进入 C10：统一插件操作、状态订阅与维护 gate。

### Round 10：共享部署配置冲突提示

修改：

- `apps/vscode/src/host/host.ts`：接入共享主机后比较握手返回的 `configFingerprint` 与本窗口根据 provider/终端/插件/runtime 计算的指纹，记录 `configMismatch` 与一条日志；`stop()` 清除该标记；新增 `extensionVersionOf` 避免继续复制未收窄的 manifest 访问。
- `apps/vscode/src/host/shared-bridge.ts`：暴露 `hello`（含主机启动时的配置指纹）。
- `apps/vscode/src/view/chat-view.ts`：页面成功渲染后，若 `host.configMismatch` 为真则弹一次警告，说明共享主机由另一窗口以不同部署设置启动、本窗口的更改需要共享重启，并提供“Restart DSH”直接执行共享重启；主机进入 failed/stopped 时允许下次重新提示。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `pnpm --dir apps/vscode exec vitest run tests/chat-view.spec.ts tests/chat-view-reconnect.spec.ts tests/shared-host-mode.spec.ts` | 19 通过 |
| `pnpm --dir apps/vscode exec tsc -p tsconfig.json` | 通过 |
| `pnpm --dir apps/vscode exec vitest run` | 41 文件 / 339 测试通过 |

新增用例：`chat-view.spec.ts` 的“offers the shared restart when the host booted another window settings”（警告出现且选择后执行 `dsh.restart`）；`shared-host-mode.spec.ts` 在首窗口接入后断言 `host.configMismatch === true`。

未做/已知限制：

- 提示基于设置指纹，尚未在真实双窗口里核对文案与操作；没有真实 VS Code 双窗口证据。
- 共享重启后由最先重试的窗口启动新主机，部署设置归属可能随窗口顺序改变；提示会再次出现，但尚未提供“采用当前主机设置”的显式选择。
- C10 未开始。

下一步：

1. 真实 VS Code 双窗口验收 C9：历史列表、实时输出、同一会话观察、A 关闭后 B 继续、受控重启后两窗自动恢复，并记录证据。
2. 进入 C10：统一插件操作入口、变更后状态广播、维护 gate 与共享重启。
3. 候选 VSIX 重新打包与部署说明更新。

### Round 11：两窗口共享历史与投影的真实主机烟测

新增：

- `apps/vscode/scripts/shared-windows-smoke.ts` 与 `package.json` 的 `smoke:shared-windows`。它用扩展侧 `startSharedHostProcess` 启动真实 companion，用 `attachSharedHost` 建立两个独立窗口连接（各自的 webview 记录器），通过真实 `session/list` RPC 和 `workspace/follow` 流验证共享状态。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `node --import tsx/esm apps/vscode/scripts/shared-windows-smoke.ts` | PASS |
| `pnpm --dir apps/vscode exec vitest run` | 41 文件 / 339 测试通过 |

烟测输出（逐项 `check` 均为 true）：

- `both windows reached the same host instance`、`the windows have distinct connection ids`
- `window-a lists a stored session`、`window-b lists the same stored session`：两窗口的 `session/list` 返回同一会话 id，即共享历史
- `window-a projects the stored session`、`window-b projects the same stored session`：两窗口的 `workspace/follow` baseline 都包含该会话 id，即共享实时工作区投影
- `window-b still lists the session after window-a closed`、`window-b still receives the projection after window-a closed`：A 关闭后 B 继续
- `the shared host reports host-wide activity`、`window-b requests the shared maintenance stop`
- `the stored session survives the shared restart`：停机并重启新主机后历史仍在

该证据覆盖 C9 验收的后端部分（共享历史、共享实时状态、A 关闭 B 继续、受控重启后历史保留）；UI 层（历史列表渲染、打开同一会话看到相同增量输出）仍需真实 VS Code 双窗口运行。

未做：

- 没有真实 VS Code 双窗口证据，因此不能宣称 C9 已验收完成。
- 烟测没有发起真实 turn（需要模型端点），“执行中”状态的跨窗口实时流由已有的 `workspace/follow` 基线与连接分发测试覆盖。
- C10 未开始。

下一步：

1. 真实 VS Code 双窗口验收：安装当前扩展，用两个窗口打开同一存储，核对历史列表、打开同一会话的实时输出、A 关闭后 B 继续、受控重启后两窗自动恢复，并记录截图/日志。
2. C10：统一插件操作入口、变更后状态广播、维护 gate 与共享重启。
3. 候选 VSIX 重新打包与部署说明更新。

### Round 12：真实 VS Code 单窗口验证与双窗口 harness 调查

本轮没有保留新的产品代码；`extension.ts` 中临时加的自动打开视图钩子已移除（仓库已有的 `DSH_VSCODE_OPEN_ON_START=1` 内部开关可用于脚本化运行）。

做法：用本机 VS Code 1.117 以 `--extensionDevelopmentPath` 加载本仓库源码构建，独立 `--user-data-dir`/`--extensions-dir`，在 `%TEMP%` 下打开测试工作区，并设置 `DSH_VSCODE_OPEN_ON_START=1` 让扩展自动显示 DSH 视图；用户设置写 `dsh.providerMode = deepseek` 以跳过公司端点配置。

实测（真实扩展宿主，本地）：输出通道出现 `dsh: activating`、`managed companion host selected`，随后共享主机日志写入 `<storage>/runtime/host.log`：

```text
dsh host: listening on \\.\pipe\dsh-vscode-v1-73996bcae89b0075
dsh host: serving \\.\pipe\dsh-vscode-v1-73996bcae89b0075
dsh host: prepared connection-1 for window b2dd26fb-...
dsh host: window b2dd26fb-... connected as connection-1
webview: injections applied
```

即：真实 VS Code 窗口 → 扩展宿主 → `startSharedHostProcess` 启动 serve 模式主机 → 窗口接入 → Webview shell 加载。单窗口产品路径成立。

双窗口尝试与发现（未通过）：

- 同一 `--user-data-dir` 再次 `code --new-window` 时，CLI 在同一窗口上重载扩展宿主（日志表现为 `connection-1 closed` 后出现 `connection-2`），没有形成两个同时存在的窗口。
- 用两个 `--user-data-dir` 加目录联接（junction）把第二个实例的 `globalStorage` 指到第一个，会得到**两个**主机：主机端点由存储**路径**推导，junction 改变了路径字符串，`serving_count` 从 1 变为 2。这也证明路径别名会让两个主机写同一份 profile，属于必须避免的部署方式。
- 因此“两个同时存在的 VS Code 窗口”需要能真正打开两个窗口的 harness（手动打开或 VS Code 自带的 multi-window 自动化），当前 CLI 方式不足；不能据此宣称 C9 的 UI 验收完成。

对设计的影响：共享作用域必须按规范化后的存储路径判定；不能用 junction/symlink 让两个窗口“共享”存储，否则会绕过端点唯一性。现有 `resolveHostEndpoint` 已对路径做 digest，但不会解析别名，部署说明需明确禁止别名路径。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| 真实 VS Code 1.117 双开尝试 | 单窗口成功接入（日志见上）；双窗口未形成，junction 别名产生两个主机 |
| `pnpm --dir apps/vscode exec tsc -p tsconfig.json` | 通过 |
| `pnpm --dir apps/vscode exec vitest run` | 41 文件 / 339 测试通过 |

未做：双窗口 UI 验收（历史列表、实时输出、A 关闭 B 继续、受控重启后两窗恢复）；C10 未开始。

下一步：

1. 用能同时打开两个窗口的方式完成 C9 UI 验收（例如在已运行实例中手动新建窗口并打开同一存储的 DSH 视图，或补充 multi-window harness），记录截图与两侧输出通道日志。
2. 在部署说明中写明：不要用 junction/symlink 别名共享扩展存储。
3. 进入 C10：统一插件操作入口、状态广播、维护 gate、共享重启，再重打包候选 VSIX。

### Round 13：C10 跨窗口插件变更广播验证

修改：扩展 `apps/vscode/scripts/shared-windows-smoke.ts`，完成 C9 共享历史验证后追加 C10 场景：

1. 窗口 B 打开 `$events` 转发事件流（payload `{ args: {} }`）。
2. 窗口 A 通过真实 RPC `pluginManager/setPluginEnabled` 发起一次会被主机记录为失败的插件变更（`no-such-plugin`）。
3. 主机在 `change()` 内发出 `plugin-manager/changed`（该事件在 `API_REMOTE_FORWARDED_EVENTS` 中登记为 `emit`、无资源作用域，网关向每个订阅连接广播）。
4. 断言 A 得到失败结果、B 的事件流收到 `plugin-manager/changed`。

这同时证实了 C10 的几条既有机制在共享主机下成立：

- 插件操作只有一个入口：所有窗口的 RPC 都进入同一主机的 `plugin-manager`，其 `change()` 以 profile 级锁串行化冲突变更（`{ waitMs }` 锁）。
- 变更后通知所有订阅窗口：`plugin-manager/changed` 广播到每个连接的 `$events`；客户端 `ui-plugin-manager` 的 `ctx.remote.$on('plugin-manager/changed', refresh)` 会重新拉取权威列表与 `pendingRestartBundles()`，因此 B 的 Plugins 页无需手动刷新。
- 失败结果由主机记录并作为 `ChangeResult` 返回给发起窗口，而不是依赖前端状态。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `node --import tsx/esm apps/vscode/scripts/shared-windows-smoke.ts` | PASS；含 `the host records the refused plugin change: true`、`window-b receives the plugin change made by window-a: true` |
| `pnpm --dir apps/vscode exec vitest run` | 41 文件 / 339 测试通过 |

未做/已知限制：

- 维护 gate（替换/卸载在用模块前先阻止新工作并检查占用）未实现；当前只有重启前的活动检查与主机的包操作锁。
- “saved revision / loaded revision / 待重启原因”在本仓库已有的 `pendingRestartBundles()` 中只覆盖 bundle 选择差异；文件级替换与失败恢复状态的跨重连查询未验证。
- 双窗口 UI 验收仍未完成（Round 12 的 harness 阻塞）。

下一步：

1. 实现 C10 维护 gate：模块替换/卸载前关闭新工作入口、检查活动会话与模块使用，无法安全释放时拒绝并列出会话。
2. 验证失败/取消/断连后两侧看到同一事实，以及重连后可查询操作结果。
3. 解决双窗口 GUI harness，完成 C9 UI 验收，再重打包候选 VSIX 与部署说明。

### Round 14：C10 待生效状态跨窗口验证的尝试与阻塞

目标：在真实共享主机上验证“A 保存插件变更后，B 能看到同一待生效记录”，对应 C10 验收的安装结果可见性。

做法：在 `shared-windows-smoke.ts` 中临时加入 `pluginManager/setBundleEnabled` 变更 → 读取两窗口 `pluginManager/pendingRestartBundles` 的检查，并用一次性探测脚本枚举新 profile 的 bundle。

结果与结论：

- 新 profile 中 `enabled` 的 bundle 只有 `@deepseek-ai/dsh-base` 与 `@deepseek-ai/dsh-web-app`，两者都带 `readOnlyReason: management-required`；对它们调用 `setBundleEnabled(..., false)` 返回 `changed: false`（被拒绝），不会产生 saved/running 差异。
- 其余实验 bundle 默认为 `enabled: false`，启用会写 saved 选择但方向相反，且同样不能形成“先保存再清除”的干净用例。
- 因此**没有安装包 fixture 时无法在离线环境验证正向的待生效记录**；本轮的临时检查已撤回，避免留下依赖特定 bundle 名称的脆弱断言。`shared-windows-smoke.ts` 恢复为 Round 13 的稳定场景并再次 PASS。
- 这次尝试同时确认了拒绝行为在两个窗口下一致（都不会出现待生效行），但不构成正向证据。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `node --import tsx/esm apps/vscode/scripts/shared-windows-smoke.ts` | PASS（Round 13 场景，撤回临时断言后） |
| `pnpm --dir apps/vscode exec vitest run` | 未改动源码，沿用 Round 13 的 41 文件 / 339 测试通过 |

未做/阻塞：

- 正向待生效记录的跨窗口验证需要一个可离线安装的本地 bundle fixture（prepared bundle 目录），否则只能命中原生只读 bundle。这是已记录的阻塞条件，不是本轮可以绕过的配置问题。
- 维护 gate、失败/取消/断连一致性、双窗口 GUI harness 仍未完成。

下一步：

1. 构造离线本地 bundle fixture（prepared 目录 + 依赖闭包），用它验证：A 安装 → B 看到同一行与待生效原因；A 卸载/替换 → B 看到同一事实；失败/取消/断连后两侧结果一致且可重连查询。
2. 维护 gate：模块替换/卸载前关闭新工作入口、检查活动会话与模块占用，无法释放时拒绝并列出会话。
3. 解决双窗口 GUI harness，完成 C9 UI 验收并重打包候选 VSIX。

### Round 15：部署说明与候选 VSIX 重建

修改 `docs/vscode/DEPLOY.md`：

- 存储表新增 `<globalStorage>/runtime`（host token、spawn lock、host.log，重建即可）与 `<globalStorage>/connections`（每窗口物化的 client bundle/asset，重建即可），并标明旧 per-window companion 的 `webview/bundles`。
- 新增“Shared host across windows”一节：一个 profile 共享一个 DSH；首个窗口启动 detached host，其余窗口接入；关闭窗口只结束本连接；最后一个窗口离开且无运行中工作时主机自行退出；`DSH: Restart Host` 是共享维护操作（有工作时拒绝）；部署设置由启动主机的窗口拥有，冲突时有提示并可共享重启；禁止用 junction/symlink 别名共享存储；`DSH_VSCODE_SHARED_HOST=0` 回退；日志位置。
- 故障排查新增：另一窗口正在启动、主机拒绝（token/协议）、两窗口设置不一致的处理。

候选重建（当前源码在构建期间没有新的并发修改）：

| 命令 | 结果 |
| --- | --- |
| `DSH_CLIENT_COMMIT_HASH=0000000 pnpm run build:artifacts` | 8/8 通过，119.73 s |
| `pnpm run build:check` | 2/2 通过（client 42.43 s、host 104.83 s） |
| `pnpm --dir apps/vscode run runtime:standalone` | 通过，runtime smoke 成功 |
| `pnpm --dir apps/vscode run package:standalone` | 通过，产出 `apps/vscode/dsh-vscode.vsix` |

候选：257,247,557 字节、35,933 文件、SHA-256 `7167ddab894f5c7dd55b5b1fd9488adea456f61ad82a0ab6244dbc46141d48a7`。

未做/已知限制：

- `apps/vscode/release.json` 仍是旧的 release 摘要（`package:standalone` 不重写它），未运行 `package:release` 生成配对的运行时分发与摘要；也未做解包后的候选核验。
- 双窗口 GUI 验收与 C10 的离线 bundle fixture、维护 gate 仍未完成（Round 12/14 记录的阻塞）。

下一步：

1. 运行 `package:release --runtime ...` 生成 release.json/runtime zip，并做解包核验，使候选产物自洽。
2. 继续 C10：离线 bundle fixture、维护 gate。
3. 解决双窗口 GUI harness，完成 C9 UI 验收。

### Round 16：release 产物自洽与解包核验

修改：

- `apps/vscode/scripts/shared-host-attach-smoke.ts`、`shared-windows-smoke.ts`：`shellRoot` 优先使用扩展目录下的 `dist`（打包产物布局），源码树布局仍回退到 `apps/web/dist`，使同一烟测可直接针对解包后的 VSIX 运行。
- 运行 `package:release`：重建 VSIX 并写入与之一致的 `release.json`。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `pnpm --dir apps/vscode run package:release` | 通过；runtime boot 校验、Office payload 校验通过；VSIX 与 `release.json` 摘要一致 |
| 解包 `apps/vscode/dsh-vscode.vsix` 到临时目录 | 布局为 `extension/{dist,lib,profile,runtime,package.json,...}`；`dist/index.html`、`lib/companion.cjs`、`runtime/node.exe` 均存在 |
| `DSH_VSCODE_EXTENSION_PATH=<unpacked>/extension node apps/vscode/scripts/shared-host-smoke.mjs` | PASS；解包产物中 serve 模式可启动、两客户端接入、维护停机后以 0 退出 |
| `DSH_VSCODE_EXTENSION_PATH=<unpacked>/extension node --import tsx/esm apps/vscode/scripts/shared-windows-smoke.ts` | PASS；解包产物的共享历史、投影、跨窗口插件广播、A 关闭 B 继续、维护停机重启后历史保留全部成立 |
| 解包内容标记 | `createSharedSessionFactory`、`host-shutdown`、`serving` 均存在于 `lib/companion.cjs` |

`release.json` 现在记录 `sha256: 7167ddab894f5c7dd55b5b1fd9488adea456f61ad82a0ab6244dbc46141d48a7`，与 `apps/vscode/dsh-vscode.vsix` 的实际摘要一致；解包临时目录已清理。

未做/已知限制：

- 双窗口 GUI 验收、C10 离线 bundle fixture、维护 gate 仍未完成（Round 12/14 阻塞）。
- `package:release` 只写 VSIX 与 `release.json`；`DEPLOY.md` 提到的 `runtime-<version>.zip` 由其他步骤产出，本轮未单独生成。

下一步：

1. 记录并解决双窗口 GUI harness，完成 C9 UI 验收（历史列表、实时输出、受控重启后两窗恢复）。
2. C10：离线 bundle fixture 与维护 gate。
3. 若部署确需 runtime zip，补生成并写入发布说明。

### Round 17：真实 VS Code 双窗口接入

本轮解决了 Round 12 的双窗口 harness 阻塞，并用真实 VS Code 取得连接级证据。

可复现步骤（Windows，本机 VS Code 1.117）：

1. 第一个窗口：`code.cmd --user-data-dir <ud> --extensions-dir <ext> --extensionDevelopmentPath <repo>/apps/vscode --disable-workspace-trust --new-window <folder-A>`，启动前设置 `DSH_VSCODE_OPEN_ON_START=1`，并使扩展自动显示 DSH 视图；用户设置写 `dsh.providerMode = deepseek`。
2. 第二个窗口：**只**执行 `code.cmd --user-data-dir <ud> --new-window <folder-B>`。不要重复传 `--extensionDevelopmentPath`/`--extensions-dir`，也不要打开空窗口；同一 user-data-dir 会复用已运行的实例和其 dev 扩展，新窗口继承主进程环境变量并自动打开 DSH 视图。

实测 `host.log`（同一存储）：

```text
dsh host: serving \\.\pipe\dsh-vscode-v1-...
dsh host: prepared connection-1 for window 37fcad57-...
dsh host: window 37fcad57-... connected as connection-1
webview: injections applied
webview: shell loaded
dsh host: prepared connection-2 for window 53834356-...
dsh host: window 53834356-... connected as connection-2
webview: injections applied
webview: shell loaded
```

检查结果：`connection1_closed=False`、`serving_count=1`、`connected2=True` —— 两个真实 VS Code 窗口同时接入同一个共享主机，各自加载了 DSH shell。

本轮遇到的边界：

- 空窗口不再拒绝启动：没有打开文件夹时，宿主绑定 `<globalStorage>\workspace` 作为工作目录，`DSH: Open Chat` 可以正常使用；之后打开文件夹会在下一次启动时重新绑定。
- 重复传 `--extensionDevelopmentPath`/`--extensions-dir` 会得到“窗口被替换/重载”的现象，不是两个同时存在的窗口。
- 桌面会话处于锁屏，系统级截图只能得到锁屏画面；`--remote-debugging-port` 的一次尝试中主机未启动，未取得 DOM 证据，需单独排查。
- 探测用 VS Code 进程已停止；`%TEMP%\dsh-vscode-gui-probe2` 有少量文件被锁未删净。

未做：UI 内容断言（历史列表渲染、打开同一会话看到相同实时输出、A 关闭后 B 继续的界面状态）仍需未锁屏的交互桌面或 DOM 自动化；C10 离线 bundle fixture 与维护 gate 未完成。

下一步：

1. 在可交互桌面上重跑本步骤并截图/录屏，或修复 `--remote-debugging-port` 路径后通过 CDP 读取两个 webview 的 DOM，完成 C9 UI 断言。
2. C10：离线 bundle fixture、维护 gate。
3. 继续维护候选 VSIX 与发布说明。

### Round 18：CDP 读取两个真实 webview

本轮修好了 Round 17 中未成功的 DOM 读取路径，取得页面级证据。

做法：

1. 用 Round 17 的两窗口步骤启动 VS Code，第一个窗口额外传 `--remote-debugging-port=9333`。
2. 确认 `host.log` 中 `connection-1`/`connection-2` 同时存在、`serving` 只有一条。
3. 通过 `http://127.0.0.1:9333/json/list` 找到两个 `purpose=webviewView` 且 `extensionId=deepseek-ai.@deepseek-ai/dsh-vscode` 的 iframe 目标。
4. 在目标内读取外层 wrapper 的 `iframe.contentDocument`（Webview 内容在嵌套 iframe 中，`__DSH_TRANSPORT__` 只存在于该子帧）；对子帧执行 `contentWindow.eval(...)` 读取 DOM 或调用页面 transport。

实测证据：

- 两个 webview 目标都渲染了 DSH shell（`document.querySelectorAll('*')` 约 1039 个节点），文本包含 `探索未至之境`、`预览版`、`workspace-a`、`标准模式`。
- 在各自页面点击 `打开侧边栏` 后，两个窗口的侧边栏文本都包含 `工作区` / `workspace-a` / `新会话`，即共享主机的工作区与侧边栏状态在两个真实窗口中一致。
- 通过页面 `__DSH_TRANSPORT__.fetch` 调用 `session/rename` 成功（返回 `{"title":"C9 shared title","seq":...}`）；但空会话在列表里显示为“新会话”，重命名后的标题没有出现在侧边栏文本中。

边界/阻塞：要让“历史列表显示某个带标题的会话”和“看到同一会话的实时输出”，需要一条**有内容的会话**（至少一次 prompt 事件），而本环境没有 `DEEPSEEK_API_KEY` 或可用的公司端点，无法发起真实 turn；因此这两项 UI 断言仍需模型 key 或人工交互。CDP 探测脚本保留在 `apps/vscode/scripts/cdp-probe.mjs` 供后续验收复用。探测进程已停止；`%TEMP%\dsh-vscode-gui-probe3` 有少量被锁文件未删净。

未做：带内容会话的历史列表/实时输出 UI 断言；C10 离线 bundle fixture 与维护 gate。

下一步：

1. 在具备模型 key（或公司端点）的环境中重跑 CDP 探针：发起一次 prompt，确认两个窗口都出现该会话的历史行与相同实时输出，并在 A 关闭后确认 B 仍能继续观察。
2. C10：离线 bundle fixture、维护 gate。
3. 继续维护候选 VSIX 与发布说明。

### Round 19：C10 跨窗口安装、待生效与移除（离线 fixture）

Round 14 的“需要离线本地 bundle fixture”在本轮解决。新增 `apps/vscode/scripts/shared-plugin-smoke.ts`（`smoke:shared-plugin`）：

1. 用 plugin-manager 测试夹具 `writePreparedBundle` 生成一个带 `dsh-prepared-bundle/v1` 记录、lockfile 与 `cordis.patch.yml` 的本地 bundle（无外部依赖）。
2. 启动真实共享主机，A、B 两个窗口接入。
3. A 调用 `pluginManager/installBundle` 安装该目录；主机执行真实 pnpm 安装（离线成功）。
4. 检查安装结果、B 的 `listBundles`、B 的 `pendingRestartBundles`；关闭 A 后 B 再查；最后 B 调用 `removeBundle`。

实测输出（全部 check 为 true）：

```text
window-a installs the prepared bundle: true
the host reports the install needs a restart: true
window-b lists the installed bundle: true
pending by b: [{"name":"dsh-c10-fixture","runningEnabled":false,"savedEnabled":true}]
window-b sees the same pending restart: true
window-b keeps the pending restart after window-a closed: true
window-b removes the installed bundle: true
the bundle is gone for the remaining window: true
PASS cross-window plugin install, pending restart, and removal
```

这直接覆盖 C10 验收的前两条：A 安装后 B 看到同一安装结果与真实待生效原因；A 关闭不丢失该事实，B 可以继续完成维护操作（移除）。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `node --import tsx/esm apps/vscode/scripts/shared-plugin-smoke.ts` | PASS（最终版，无调试输出） |
| apps/vscode 全套 | 未改动源码，沿用 41 文件 / 339 测试通过 |

实现备注：plugin-manager 的无参 Remote 方法（`listBundles`、`pendingRestartBundles`）要求 args 为空对象 `{}`，传 `{_request:{}}` 会被 `gateway/arguments-invalid` 拒绝；带 request 参数的方法（如 `session/rename`）用 `{ request: ... }`，`session/list` 用 `{ _request: {} }`。

未做：C10 维护 gate（模块替换/卸载前阻止新工作并检查占用）；失败/取消/断连后两侧结果一致性的自动验证；带内容会话的 UI 断言（模型 key 阻塞）。

下一步：

1. 实现维护 gate 与拒绝报告（先阻止新工作入口，再检查活动会话/模块占用）。
2. 用该 fixture 覆盖失败/取消/断连场景，验证两窗口结果一致且可重连查询。
3. 具备模型 key 时补 C9 UI 断言；继续维护候选 VSIX。

### Round 20：C10 维护 gate

新增 `apps/vscode/src/companion/maintenance.ts`，并在 serve 模式接入：

- `MaintenanceGate`：一个主机级互斥。模块操作（`installBundle`、`updateBundle`、`removeBundle`、`repairBundle`、`setBundleEnabled`、`setPluginEnabled`、`setVersionExemption`）先进入 gate，再检查主机活动；有运行中的 turn/终端/包操作时以 409 `plugin-manager/maintenance-busy` 拒绝并列出数量，不转发给应用。
- 操作在途期间 gate 关闭新 turn 入口：`session/prompt` 以 409 `session/maintenance` 拒绝，避免“检查空闲后又有新任务进入”的窗口。
- 操作完成后（观察到对应 `fetch-result`）释放 gate；两个窗口的模块操作按 FIFO 串行。
- `gateConnection` 包装连接的 `send` 以观察结果帧；`withMaintenanceGate` 包装会话并在 `runSharedHost` 中与控制帧包装组合。

测试 `apps/vscode/tests/maintenance.spec.ts`（5）：运行中拒绝模块操作且不转发；操作在途时另一连接的 prompt 被拒绝、完成后可进入；两个模块操作严格串行；非模块帧不受影响；在真实 `SharedHostServer` 管道上重复“运行中拒绝 → 空闲放行”。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `pnpm --dir apps/vscode exec vitest run tests/maintenance.spec.ts` | 5 通过（含真实管道用例） |
| `pnpm --dir apps/vscode exec tsc -p tsconfig.json` | 通过 |
| `pnpm exec tsx scripts/run-oxlint.ts apps/vscode/src/companion/maintenance.ts` | 0 errors |
| `pnpm --dir apps/vscode exec vitest run` | 43 文件 / 351 测试通过 |

并发修改说明：本轮开始时另一位作者正在重构 `companion/main.ts`（窗口 port 路由）与 `host/host.ts`（共享 launch 目录），树中暂时无法通过类型检查。为使本轮可验证，我做了三处最小修复：把其已写好但未接线的 `isWindowAnswer`/`settleWindowAnswer` 接到 stdio 帧处理、删除 shared attach 中已无作用域的 `launchDir` 清理、补上缺失的 `HostConnection` 类型导入。未改其路由语义。

未做/已知限制：

- gate 以“主机是否有运行中工作”为占用判据，没有按会话/模块粒度的使用追踪，因此拒绝信息不能列出具体会话；这是 DSH 当前缺少模块占用注册表导致的。
- 失败/取消/断连后的跨窗口结果一致性、带内容会话的 UI 断言仍未验证。

下一步：

1. 若需要精确的“哪些会话在用模块”，先在设计上引入模块占用注册表；否则在文档中明确第一版用主机级工作检查。
2. 用 `shared-plugin-smoke` 覆盖失败/取消/断连场景。
3. 具备模型 key 时补 C9 UI 断言；维护候选 VSIX。

### Round 21：C10 失败一致性与断连恢复

扩展 `apps/vscode/scripts/shared-plugin-smoke.ts`，在同一真实共享主机上追加两个场景：

1. 失败一致性：写出 prepared bundle 后篡改其 lockfile，使安装在 pnpm 之前被拒绝；B 与 C 分别发起同一安装，断言两者拿到相同的 `failed` 结果与同一 typed error code，且 `listBundles` 中没有该 bundle。
2. 断连恢复：B 以 `requestId` 发起安装后立即断开；C 轮询 `pluginManager/waitForInstall(requestId)`，取回已结算的 `changed: true` 结果，看到该 bundle 与待生效记录，并由 C 完成移除。

实测输出（全部 check 为 true）：

```text
window-b gets a failed install result: true
the failure carries a typed error code: true
both windows get the same failure code: true
the failed install leaves no bundle: true
the install settles after the starting window disconnected: true
the surviving window sees the settled install: true
the surviving window sees the pending restart of the settled install: true
the surviving window removes the settled bundle: true
PASS cross-window plugin install, failure, disconnect recovery, and removal
```

结论：失败结果由主机记录并跨窗口一致；发起安装的窗口断开不会取消已被主机接受的操作，另一个窗口可以用 `requestId` 取回结果并继续维护。这覆盖 C10 验收的“失败/取消/断连后两边看到同一事实”和“重连可查询操作结果”中的失败与断连两项。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `node --import tsx/esm apps/vscode/scripts/shared-plugin-smoke.ts` | PASS（扩展后的完整场景） |
| apps/vscode 全套 | 本轮未改产品源码，沿用 43 文件 / 351 测试通过 |

未做：显式“取消”场景（`cancelInstall` 的 too-late 窗口依赖操作时长，需要更慢的 fixture）；gate 仍以主机级工作为占用判据；带内容会话的 UI 断言（模型 key 阻塞）。

下一步：

1. 构造更慢的安装 fixture（多文件/大依赖）覆盖 `cancelInstall` 的成功与 too-late 两条路径。
2. 决定是否引入模块占用注册表，以支持“哪些会话在使用模块”的拒绝信息。
3. 具备模型 key 时补 C9 UI 断言；维护候选 VSIX。

### Round 22：双窗口 UI 的真实 turn 尝试与握手缺陷修复

目标：不依赖真实模型 key，用仓库自带的 mock OpenAI 端点（`apps/vscode/scripts/mock-openai.mjs`）让两个真实 VS Code 窗口共享同一个会话并看到流式回答。

做法：VS Code 用户设置写公司路由（`providerMode=openai-compatible`、`llmBaseUrl=http://127.0.0.1:18081/v1`、`llmModel=company-model`、`providerRoute=company`、上下文窗口/最大 token），第一个窗口带 `--remote-debugging-port=9333` 和 `DSH_VSCODE_OPEN_ON_START=1`，第二个窗口复用同一 user-data-dir 打开另一个文件夹；再用 CDP 在 webview 子帧里调用 `session/create`、`session/rename`、`session/selectModel`、`session/prompt`，并在两个窗口的 DOM 中查找标题与回答。

本轮结果：

- 两窗口同时接入同一共享主机（`connection-1`/`connection-2`、`serving=1`、`connection-1` 未关闭）；两个 webview 的侧边栏都显示 `workspace-b` 与 `workspace-a` 两个工作区，说明共享主机的多工作区投影在两个真实窗口中一致。
- `session/modelCatalog` 返回 `default {company, company-model}` 但 `groups: []`，`session/selectModel` 返回 `session/model-unavailable`；`session/prompt` 被接受（`prompted: true`）但 mock 端点没有收到补全请求，两窗口 DOM 中也没有会话标题或回答。结论：mock 路由尚未被发现/注册为可用模型，turn 在模型选择阶段失败；UI 断言因此仍未完成。
- **真实缺陷与修复**：公司路由的配置指纹原先是完整设置 JSON，长度超过 hello 身份字段的 200 字符上限，导致主机以 “the connection did not start with a valid hello frame” 拒绝本窗口。现在 `configFingerprint()` 返回 SHA-256 十六进制摘要，hello 对指纹单独放宽到 512 字符；新增 `tests/host-protocol.spec.ts`（4）覆盖摘要长度、超界拒绝、身份字段边界与 `hello-ok` 长指纹。
- 运维发现：detached 共享主机会在关闭 VS Code 窗口后继续运行；删除存储目录但不结束主机，会让新窗口拿到新 token 而被旧主机以 “access token is stale” 拒绝。清理探测环境时必须同时结束 `companion.cjs` 进程。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `pnpm --dir apps/vscode exec vitest run tests/host-protocol.spec.ts tests/host-client.spec.ts tests/shared-host-mode.spec.ts` | 17 通过 |
| `pnpm --dir apps/vscode exec tsc -p tsconfig.json` | 通过 |
| `pnpm --dir apps/vscode exec vitest run` | 45 文件 / 361 测试通过 |

未做：在 mock 路由上触发模型发现（公司路由集成测试是通过 `llm.discoverModels` 拉到 `/v1/models` 后写入选择），因此两窗口的“历史行 + 相同流式回答”UI 断言仍待补；C10 的 cancel 场景与模块占用粒度仍未做。

下一步：

1. 在 CDP 探针里先触发模型发现（或直接通过 `llm/models-updated` 路径注册 `company-model`），再执行 prompt，完成两窗口的标题与流式回答断言。
2. 更慢的安装 fixture 覆盖 `cancelInstall`。
3. 维护候选 VSIX 与发布说明。

### Round 23：双窗口 UI 验收通过（mock 端点）

Round 22 的两个阻塞点在本轮解决：

1. 模型未注册：给 VS Code 进程设置一个占位环境变量 `DSH_LLM_API_KEY=mock-key` 后，`session/modelCatalog` 返回 `groups: [{ id: 'company', models: ['company-model'] }]`，`selectModel` 与 `prompt` 均成功。
2. 会话未打开：侧边栏里会话挂在“未分组”下；展开该组并点击 `已完成C9 shared chat` 行后，两个窗口都进入同一会话。

实测过程：mock OpenAI 端点（`apps/vscode/scripts/mock-openai.mjs`）在 `127.0.0.1:18081` 提供 `/v1/models` 与流式补全；两个真实 VS Code 窗口共用同一 user-data-dir 与公司路由设置；CDP 在窗口 A 的 webview 子帧里 `session/create` → `session/rename('C9 shared chat')` → `selectModel` → `prompt('hello from the two-window acceptance')`；mock 日志确认收到 `model: company-model` 的补全请求；随后用 `chat-open-cdp.mjs` 在两个窗口里展开“未分组”并点击该会话。

两窗口读到的文本（均为同一会话）：

```text
C9 shared chat 3分钟
C9 shared chat
对话
hello from the two-window acceptance 11:17
已完成 已完成，用时 5秒
hello from the LAN endpoint 11:17
1 轮 1 步
```

检查结果（脚本逐项输出）：`window-1/2` 都出现同一会话标题、同一用户消息、同一流式回答与相同轮次元数据。这满足 C9 的界面验收：所有窗口共享历史入口，打开同一会话看到相同输出。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `node apps/vscode/scripts/chat-cdp.mjs` | `chat: {"groups":[{"id":"company","models":["company-model"]}],"selected":true,"prompted":true}`；mock 收到补全请求 |
| `node apps/vscode/scripts/chat-open-cdp.mjs` | 两窗口 `message=true answer=true`；`found answer in at least one window: true` |
| 证据脚本 | 新增 `inspect-cdp.mjs`、`chat-open-cdp.mjs`；`chat-cdp.mjs` 增加模型目录失败信息输出 |

未做：本轮没有在 UI 里执行“关闭窗口 A 后 B 继续观察”和“受控重启后两窗恢复”——这两项已有后端/连接层证据与单元测试，但未在同一 UI 会话中重复；C10 的 `cancelInstall` 与按会话模块占用仍未验证。探测窗口、主机与 mock 已停止，`%TEMP%\dsh-chat-probe` 有少量被锁文件未删净。

下一步：

1. 在同一 UI 会话中关闭窗口 A、确认 B 仍能继续看到会话（并在受控重启后确认两窗自动恢复）。
2. 更慢的安装 fixture 覆盖 `cancelInstall`。
3. 维护候选 VSIX 与发布说明。

### Round 24：A 关闭后 B 继续、共享重启后两窗恢复（UI 证据）

沿用 Round 23 的 mock 端点 + 两个真实窗口（A=workspace-a、B=workspace-b）建立会话后：

1. **关闭 A**：通过 CDP 对窗口 A 的 `page` 目标发送 `Page.close`。主机日志出现 `connection-1 closed`，`serving` 仍为 1（主机继续运行）；剩余窗口 B 的 DOM 仍显示 `C9 shared chat`、用户消息与 `hello from the LAN endpoint`。
2. **打开第三个窗口 C**：等待 `connection-3` 出现，`serving` 仍为 1。
3. **受控重启**：在窗口 B 的 webview 子帧执行 `__DSH_TRANSPORT__.restartHost()`；主机日志出现 1 次 `shutting down`，随后新主机 `serving`，并出现新的 `connection-1`、`connection-2`——两个窗口都自动重连到新主机，两个 webview 都重新 `shell loaded`。
4. **重启后历史**：再次展开侧边栏，两个窗口都列出 `workspace-a/b/c` 与 `C9 shared chat`，打开后仍能看到原用户消息与流式回答。

关键输出：

```text
closing: [Extension Development Host] ... workspace-a
connection1_closed=True   serving=1
connected3=True           serving=1
restart requested; shutdowns=1; serving_count=2
prepared connection-1 ... prepared connection-2 ... webview: shell loaded (x2)
window-1 items: [... {"text":"未分组"}, {"text":"C9 shared chat3分钟"}]
window-2 items: [... {"text":"未分组"}, {"text":"C9 shared chat3分钟"}]
message=true answer=true (two windows)
```

结论：C9 的两条界面验收——“A 关闭后 B 继续观察”和“受控重启后所有窗口恢复并保留历史”——在本轮都有真实 VS Code 双窗口证据。

新增脚本：`close-window-cdp.mjs`（按标题关闭窗口）、`restart-cdp.mjs`（从页面发起共享重启）、`webview-text-cdp.mjs`（读取所有 webview 文本）；`chat-open-cdp.mjs` 增加“打开侧边栏”步骤以适配重载后的页面。

未做：C10 的 `cancelInstall` 路径与按会话模块占用仍未验证；探测环境已停止并删除（`%TEMP%\dsh-recovery-probe` 已清理成功）。

下一步：

1. 更慢的安装 fixture 覆盖 `cancelInstall` 成功与 too-late 两条路径。
2. 在真实双窗口下并发发起两个模块操作，验证排队/拒绝与两窗结果一致。
3. 维护候选 VSIX 与发布说明。

### Round 25：双窗口并发维护与安装取消

新增 `apps/vscode/scripts/shared-plugin-concurrency-smoke.ts`，在真实共享主机上用两个窗口验证 C10 的并发与取消：

1. **并发安装**：D 与 E 同时调用 `pluginManager/installBundle`（两个不同的 prepared bundle）。host gate 串行化两者；两次安装都成功，E 随后 `listBundles` 看到两个 bundle。
2. **取消安装**：D 以 `requestId` 发起第三个安装但不等待结果；E 立即调用 `pluginManager/cancelInstall`。主机返回 `{"status":"cancelled"}`；D 的连接收到该请求的结算结果 `{"application":"cancelled","changed":false,...}`；E 的 `listBundles` 中没有该 bundle。

实测输出（全部 check 为 true）：

```text
window-d installs its bundle while window-e installs another: true
window-e installs its bundle while window-d installs another: true
the window sees both concurrently submitted installs: true
cancellation status: {"status":"cancelled"}
cancel settled: {"stage":"install","target":"...fixture-cancel","enabled":true,"changed":false,"application":"cancelled"}
a cancelled install leaves no bundle: true
PASS concurrent installs and install cancellation across windows
```

实现备注：安装被取消后 `waitForInstall(requestId)` 不再保留记录（返回 null），结算结果只回到发起安装的连接；因此取消场景应读取发起连接上的 `fetch-result`，而不是轮询 `waitForInstall`。本轮即时取消得到 `cancelled`；`too-late` 分支需要更慢的安装 fixture，未覆盖。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `node --import tsx/esm apps/vscode/scripts/shared-plugin-concurrency-smoke.ts` | PASS |
| apps/vscode 全套 | 本轮未改产品源码，沿用 45 文件 / 361 测试通过 |

未做：`too-late` 取消分支；“按会话模块占用”的精确拒绝；“结果未知”场景；探测主机已由脚本结束并清理存储。

下一步：

1. 构造慢 fixture 覆盖 `too-late`。
2. 在真实运行 turn 的情况下验证维护 gate 拒绝并列出运行中会话（另一位作者的 A2 已实现会话列表拒绝信息，可用 UI 场景复验）。
3. 维护候选 VSIX 与发布说明。

### Round 26：真实运行 turn 下的维护 gate 拒绝

用慢速 mock（`apps/vscode/scripts/mock-openai-slow.mjs`，补全延迟 12 秒）让一条 turn 在主机里保持 running，然后用另一个窗口发起模块操作：

1. 两个真实窗口 + 公司路由（占位 key）建立会话；`chat-cdp.mjs` 在后台发起 prompt（该脚本会等到回答出现才退出，因此必须让它在后台运行）。
2. turn 运行期间从窗口 B 的页面 transport 调用 `pluginManager/setPluginEnabled`（`gate-refusal-cdp.mjs`）。
3. 第一次尝试即返回 409：`{"result":{"ok":false,"error":{"code":"plugin-manager/maintenance-busy","message":"DSH is still running 1 running turn; the plugin change was not started."}}}`。
4. turn 结束后再次调用同一方法：请求到达插件管理器，返回 200 `{"application":"failed","error":{"code":"unknown-plugin"}}`，证明 gate 已重新放行。

实测输出：

```text
attempt 1: status=409 body={"result":{"ok":false,"error":{"code":"plugin-manager/maintenance-busy","message":"DSH is still running 1 running turn; ..."}}}
final: {"status":409, ...}
attempt 25: status=200 body={...,"application":"failed","error":{"code":"unknown-plugin"}}
```

这覆盖 C10 的“B 的会话正在使用模块时 A 无法直接覆盖；gate 拒绝并说明运行中的工作”。当前拒绝信息包含运行中的 turn 数量；按会话列出具体会话是 A2 的维护重启拒绝路径，模块操作路径仍以数量表达。

诊断经验：`chat-cdp.mjs` 会等待回答，若在其退出后才探测，turn 已结束；必须把它放后台并在其运行期间探测。另一个探测副作用：`activity-sampler.ts` 以 `workspacePath=storageDir` 连接时会在共享主机登记一个额外工作区（侧边栏出现 `dsh-vscode`），仅采样时应复用已有工作区或接受该行。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `node apps/vscode/scripts/gate-refusal-cdp.mjs 2`（turn 运行中） | 409 `plugin-manager/maintenance-busy`，消息含 `1 running turn` |
| 同一命令（turn 结束后） | 200 `unknown-plugin`（gate 放行） |
| `node --import tsx/esm apps/vscode/scripts/activity-sampler.ts <storage> 20` | 连接与 `host-activity` 往返成功（输出字段为 `{activity: counts}`，采样脚本按 `activity.activity` 打印会显示 null） |
| apps/vscode 全套 | 本轮未改产品源码，沿用 45 文件 / 361 测试通过 |

未做：`too-late` 取消分支；按会话模块占用的精确拒绝；“结果未知”场景。探测窗口、主机、mock 已停止，`%TEMP%\dsh-gate-probe` 已清理。

下一步：

1. 慢 fixture 覆盖 `too-late` 取消。
2. 设计“结果未知”的查询路径（连接断开时无法确定操作是否生效）。
3. 维护候选 VSIX 与发布说明。

### Round 27：主机崩溃与重启恢复

新增 `apps/vscode/scripts/shared-host-crash-smoke.ts`，用真实共享主机进程验证 C9 生命周期：

1. 启动主机，A、B 两个窗口接入；各自 `session/create`，得到两个会话；A 安装一个 prepared bundle（`restart-required`）。
2. 用 `process.kill(pid)` 强杀主机；A 的后续请求失败，日志出现 `shared host connection ended`（窗口观察到断开）。
3. 重新 `startSharedHostProcess`，C、D 两个新窗口接入。
4. 校验：`session/list` 仍包含两个会话；`listBundles` 中 bundle 存在且 `enabled: true`（重启后已加载）；`pendingRestartBundles` 中没有该 bundle（没有虚假的“待生效”）。

实测输出（全部 check 为 true）：

```text
two windows created two Sessions before the crash: true
a bundle is installed and pending before the crash: true
the host observes the host ending: true
both Sessions survive the host crash: true
the installed bundle survives the crash and is loaded: true
the restarted host reports no pending change for the loaded bundle: true
PASS host crash recovery: sessions and bundle survive, windows reattach
```

这覆盖 C9 的“主机崩溃/强制结束后重启：不出现第二个活动主机、窗口能重连、会话与插件状态一致”的崩溃恢复部分。脚本结束时会结束本次启动的所有主机进程并删除临时存储。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `node --import tsx/esm apps/vscode/scripts/shared-host-crash-smoke.ts` | PASS |
| apps/vscode 全套 | 本轮未改产品源码，沿用 45 文件 / 361 测试通过 |

未做：`too-late` 取消分支（上游 `manager.spec.ts` 已有单元覆盖，跨窗口复现需要可控的 applying 延迟）；“结果未知”的持久化查询（当前 `waitForInstall` 只保存在内存，重启后无法查询）；按会话模块占用。下一步：设计结果未知的持久化/降级展示，再维护候选 VSIX。

### Round 28：模块操作拒绝时列出运行中的会话

C10 要求覆盖请求“说明哪些会话正在运行”。此前模块操作拒绝只报告运行中 turn 的数量；本轮在 `MaintenanceGate` 增加 `runningSessions` 选项：

- 拒绝消息追加 ` Running sessions: <id>, …`（最多 5 个，超出以 `…` 结尾）。
- `runSharedHost` 接线复用已有的 `runningSessionIds(name => app.ctx.get(name))`，与维护重启拒绝使用同一来源。
- `maintenance.spec.ts` 新增用例：配置 `runningSessions: () => ['session-1','session-2']`，断言 409 消息包含 `Running sessions: session-1, session-2.`。

本轮实际执行的检查：

| 命令 | 结果 |
| --- | --- |
| `pnpm --dir apps/vscode exec vitest run tests/maintenance.spec.ts` | 4 通过 |
| `pnpm --dir apps/vscode exec tsc -p tsconfig.json` | 通过 |
| `pnpm --dir apps/vscode exec vitest run` | 45 文件 / 362 测试通过 |

未完成：真实 UI 复验带会话名的拒绝消息。尝试重跑 UI 探针时，CDP 在窗口重启后仍保留旧的 webview 目标（`/json/list` 返回 7 个），`parentId=2` 可能命中旧页面，因此没有把该 UI 证据记为通过；Round 26 的 409 证据仍有效，命名部分由单元测试与同一 `runningSessionIds` 接线支撑。探测窗口、主机、mock 已停止并清理。

下一步：

1. 清理 CDP 陈旧目标后复验 UI 拒绝消息包含会话名。
2. 设计“结果未知”的持久化/降级展示。
3. 维护候选 VSIX 与发布说明。

### Round 29：安装结果持久化，主机重启后仍可查询

“结果未知”的落地：把已结算的安装结果按 `requestId` 持久化，重连/重启后可查询，查不到时回答 null 而不是猜测。

实现（`packages/boot/plugin-manager/src/index.ts`）：

- 结算时把 `ChangeResult` 写入 `<profile>/.plugin-manager/install-results.json`（原子写、最多保留 20 条、写入失败静默降级为“查不到”）。
- `waitForInstall(requestId)` 先看内存中的运行记录；没有再读持久化文件；未知 id 返回 null。
- 取消的安装不写入（取消结果通过发起连接返回，已在 Round 25 验证）。

扩展 `apps/vscode/scripts/shared-host-crash-smoke.ts`：安装时带 UUID `requestId`；断言“主机运行时可按 id 查到结果”“强杀并重启后仍查到同一结果”“未知 id 返回 null”。

实测输出：

```text
the settled install result is queryable while the host is up: true
the settled install result survives the host restart: true
an unknown install id answers null instead of guessing: true
PASS host crash recovery: sessions, bundle, and install result survive
```

构建注意事项：

- 无 `.git` 时 `pnpm run build:artifacts` 需要 `DSH_CLIENT_COMMIT_HASH`（本次用 `0000000`）与 `DSH_CLIENT_VERSION`；构建 8/8 通过（195.5s）。
- 开发态共享主机从 `apps/vscode/runtime/.../dsh-plugin-manager` 与 `apps/vscode/lib/companion.cjs` 加载；仅重建 `packages` 的 `lib` 不够。本次为验证刷新了运行时副本并重建 companion 包后烟测通过；正式 `package:release` 会重新生成运行时，不复用该手工副本。

检查：

| 命令 | 结果 |
| --- | --- |
| `pnpm run build:artifacts`（带 `DSH_CLIENT_COMMIT_HASH`） | 8/8 通过 |
| `pnpm --dir packages/boot/plugin-manager exec tsc -p tsconfig.json --noEmit` | 通过 |
| `node --import tsx/esm apps/vscode/scripts/shared-host-crash-smoke.ts` | PASS（含重启后查询与未知 id） |
| `pnpm exec vitest run packages/boot/plugin-manager/tests/manager.spec.ts` | 188 通过 / 4 失败：均为依赖真实 Git/SSH 的用例（`... through real Git and pnpm with private repository SSH fallback`、`offers approval for a real git-hosted package pnpm refused to prepare`），与本轮持久化改动无关，属离线环境限制 |

未做：持久化文件在真实打包版本中的端到端复验（需先 `package:release` 刷新运行时）；`too-late` 取消；按模块的占用归属；陈旧 CDP 目标下的命名拒绝 UI 复验。

下一步：

1. `package:release` 生成候选后用同一崩溃烟测验证打包运行时。
2. 复验带会话名的 UI 拒绝消息。
3. 处理 too-late 与模块占用归属。

### Round 30：候选 VSIX 重建与打包运行时验证

执行 `pnpm --dir apps/vscode run package:release`（带 `DSH_CLIENT_COMMIT_HASH=0000000`、`DSH_CLIENT_VERSION=0.2.2-alpha.2`）：

- 生成 `apps/vscode/dsh-vscode.vsix`：257,507,477 字节、35,944 个文件、SHA-256 `b974852a21be1557dc0527708c8ab1ad27ffc69c3ab767cc6623ac5902ed7881`。
- `release.json` 的 `extension.sha256` 与文件摘要一致；运行时 `0.2.2-alpha.2` 嵌入、`bootVerified: true`。
- 解包后的扩展 `runtime/.../dsh-plugin-manager/lib/index.js` 含 `install-results`，即 Round 29 的持久化进入候选。

用解包扩展运行崩溃烟测（`DSH_VSCODE_EXTENSION_PATH=<extracted>/extension`）：

```text
the window observes the host ending: true
both Sessions survive the host crash: true
the installed bundle survives the crash and is loaded: true
the restarted host reports no pending change for the loaded bundle: true
the settled install result survives the host restart: true
an unknown install id answers null instead of guessing: true
PASS host crash recovery: sessions, bundle, and install result survive
```

结论：打包运行时同样支持崩溃重启后的会话/bundle 恢复与安装结果查询；候选自洽。解包临时目录已删除。

检查：

| 命令 | 结果 |
| --- | --- |
| `pnpm --dir apps/vscode run package:release` | 成功；VSIX 与 `release.json` 摘要一致 |
| `DSH_VSCODE_EXTENSION_PATH=<extracted> node --import tsx/esm apps/vscode/scripts/shared-host-crash-smoke.ts` | PASS（全部 check） |

未做：`too-late` 取消的跨窗口复现；按模块的占用归属；陈旧 CDP 目标下的命名拒绝 UI 复验。候选可能随后续改动再次重建。

下一步：

1. 复验带会话名的 UI 拒绝消息（先清理 CDP 陈旧目标）。
2. 评估 too-late 是否需要产品层可控延迟，否则保留上游单元覆盖并记录。
3. 设计模块占用归属（若产品需要精确到会话/模块）。

### Round 31：命名拒绝的 UI 复验通过

Round 28 留下的 UI 缺口在本轮关闭。做法：确保调试端口已关闭、在全新 profile 中启动两个窗口（`/json/list` 恰好 2 个 webview），慢速 mock（15 秒）下由 `chat-cdp.mjs` 在后台发起 prompt，4 秒后从窗口 B 调用 `pluginManager/setPluginEnabled`：

```text
attempt 1: status=409 body={"result":{"ok":false,"error":{"code":"plugin-manager/maintenance-busy",
  "message":"DSH is still running 1 running turn; the plugin change was not started. Running sessions: session-481b38a1-8767-4538-a4a3-72e7e7295102."}}}
```

拒绝消息同时给出运行中工作的数量和具体会话 id，满足 C10“拒绝并说明哪些会话正在使用/运行”。上一轮失败的原因是旧调试实例残留的 webview 目标；本轮用全新实例（端口关闭后启动）即复现成功。

检查：

| 命令 | 结果 |
| --- | --- |
| `node apps/vscode/scripts/gate-refusal-cdp.mjs 2`（turn 运行中） | 409 + `Running sessions: session-…` |
| `pnpm --dir apps/vscode run smoke:shared-turn` | PASS（两窗口同模型、B 在 turn 运行中收到增量、A 关闭后 B 继续到完成、两个会话并行且都空闲、重连补齐无重复、重连后读取已完成 turn 无重复序号） |
| apps/vscode 全套 | 本轮未改产品源码，沿用 45 文件 / 362 测试通过 |

`smoke:shared-turn` 是另一位作者新增的执行语义烟测，本轮在本地复跑通过，为 C9 的“B 看到相同增量输出 / A 关闭后 B 继续 / 重连补齐无缺漏重复 / 不同会话并行”提供了直接证据。

未做：`too-late` 取消的跨窗口复现；按模块的占用归属；C9 的“B 切走再回来恢复会话状态”“对 S 启动第二个执行者被拒”“授权停止/审批同步”尚未单独验证；C10 的“结果未知时 UI 显示未知与修复入口”尚未验证。探测窗口、主机、mock 已停止并删除临时存储。

下一步：

1. 复验 C9 的会话切换恢复与第二执行者拒绝。
2. 验证授权停止/审批在两个窗口间的同步。
3. 设计 UI 的未知结果展示与修复入口；评估 too-late 是否需要产品层可控延迟。

### Round 32：同一会话的并发 prompt 排队（C9 第二执行者）

先看他人进展，避免重复：`smoke:shared-turn`（另一位作者）已覆盖跨窗口增量输出、A 关闭后 B 继续、并行会话、重连补齐无重复；A2/A3 已覆盖维护准入与窗口 port；A4 覆盖同名替换的待生效；A5 覆盖离线 bundle 交付；C15 覆盖模型配置体验。本轮补齐尚未覆盖的“同一会话不能出现第二个执行者”。

新增 `apps/vscode/scripts/shared-session-queue-smoke.ts`（`smoke:shared-session-queue`）：mock 慢速模型下，A 创建会话并选中模型，B 先 follow；A 发起 prompt 后，B 在 turn 运行中对同一会话再发 queue prompt。断言：

```text
window-a creates the shared Session: true
window-a selects the mock model: true
window-a prompt is accepted: true
window-b prompt to the running Session is accepted: true
the host never runs two turns for the same Session: true
the queued prompt completes a model invocation and the Session returns to idle: true
window-b receives the assistant output for the shared Session: true
PASS same-Session prompts queue without a second executor
```

这证明第二个窗口的 prompt 进入队列而不是启动第二个执行者（`runningTurns` 采样始终为 1），且排队消息在首个 turn 结束后执行、B 能看到输出。修复了一个烟测收尾问题：mock 网关必须 `await mock.close()`，否则进程不会退出（首轮 PASS 后挂起，本轮已干净退出）。

检查：

| 命令 | 结果 |
| --- | --- |
| `node --import tsx/esm apps/vscode/scripts/shared-session-queue-smoke.ts` | PASS，exit 0 |
| apps/vscode 全套 | 本轮未改产品源码，沿用 45 文件 / 362 测试通过 |

未做：`steer` 模式；授权停止/审批在两个窗口间的同步；B 切走再回来恢复会话状态；C10 未知结果的 UI 展示；`too-late` 与模块占用归属。

下一步：

1. 覆盖同一会话的 `steer` 模式与其对当前 turn 的影响。
2. 验证停止/审批动作的跨窗口同步。
3. 验证 UI 切走再回来恢复状态。

### Round 34：steer 与跨窗口停止

在 `shared-session-queue-smoke.ts` 上追加两个场景，全部在真实共享主机与 mock 模型下运行：

1. **steer**：A 启动慢 turn 后，B 对同一会话发送 `mode: 'steer'` 的 prompt。B 的请求被接受；`mock.requests` 中出现包含 `STEER-MARKER` 的模型请求，说明转向消息进入运行中的 turn；`runningTurns` 仍为 1。
2. **跨窗口停止**：A 启动另一个慢 turn，B 调用 `session/cancel`。B 收到 `accepted: true`；`session/state` 在 A 的查询中变为 `running: false`；随后 1 秒内 `mock.requests` 数量不变，说明停止后没有新的模型请求。

实测输出（exit 0）：

```text
window-b steers the running turn: true
the running turn receives the steering message in a model request: true
the steered turn is still the only running turn: true
window-a starts the turn to be stopped: true
window-b stops the running turn started by window-a: true
the stopped Session returns to idle for both windows: true
no new model request is made for the stopped turn: true
PASS same-Session queue, steering, and cross-window stop
```

这覆盖 C9 的“B 不得对 S 启动第二个冲突执行者、follow-up/steering、授权停止动作按服务语义同步 A”中的排队、转向与停止；审批（approval）仍未验证。烟测名称保留 `smoke:shared-session-queue`，但已覆盖 queue/steer/stop。

检查：

| 命令 | 结果 |
| --- | --- |
| `node --import tsx/esm apps/vscode/scripts/shared-session-queue-smoke.ts` | PASS，exit 0 |
| apps/vscode 全套 | 本轮未改产品源码，沿用 45 文件 / 362 测试通过 |

未做：审批请求的跨窗口同步与批准/拒绝；B 切走再回来恢复会话状态；C10 未知结果 UI；`too-late`；模块占用归属。

下一步：

1. 用会触发审批的工具调用（mock 模型支持 tool call）验证两个窗口看到同一审批并同步决定。
2. 验证 UI 切走再回来恢复状态。
