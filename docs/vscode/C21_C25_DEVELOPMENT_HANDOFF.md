# C21–C25 开发交接说明

> 当前状态（2026-11-18 更新）：C21/C22/C25 的扩展侧与 carrier 侧修复已实现并通过单元/构建回归，本文列出的“build:artifacts 因缺 Git 元数据失败”“runtime 缺随包 pnpm、companion-smoke 无法启动”“未重打候选 VSIX”均已不再成立：合成标记构建 8/8 + `build:check` 2/2、`runtime:standalone` 成功、候选 VSIX 解包验证通过。逐轮证据见 [ROUND12](C1_C25_DEVELOPMENT_ROUND12.md)、[ROUND15](C1_C25_DEVELOPMENT_ROUND15.md)、[ROUND20](C1_C25_DEVELOPMENT_ROUND20.md)；仍未做的是真实 GUI、真实公司网关、双窗口与 `gen-cordis-catalog` 的既有类型链接修复。

日期：2026-11-17（Asia/Shanghai）。本文是交给其他开发人员的待实施教程与验收清单，不是实现完成报告。问题依据见 [生态排查](INTRANET_PLUGIN_ECOSYSTEM_REVIEW.md) 与 [场景复查](VSCODE_61_SCENARIO_REVIEW.md)；C1–C20 的步骤见 [代码验收及开发交接](C1_C20_ACCEPTANCE.md)。本次已记录的后续编号截至 C25，不新增未知编号。

## 目标与范围

交付目标是让公司同事在纯内网 VS Code 中顺利使用 DSH：安装离线 VSIX 后使用随包运行时，填写公司 OpenAI-compatible URL/可选 key，通过 API 获取并选择模型，在本地工作区对话、发送附件、使用交互终端，以及加载追加插件的界面和图片。不要求 DeepSeek 登录，不依赖开发仓库或系统 pnpm，不通过新增 HTTP 服务绕过现有 Webview bridge。

以下步骤只修复 VS Code 载体适配。沿用 DSH 的上传、流、模块注册表、权限和持久化机制；不要修改 agent loop，不降低 CSP，不把任意磁盘路径暴露给 Webview。每项完成须提供“用户动作→Webview→扩展→companion→原服务→应答”的调用链证据。代码评估和隔离 fixture 可以用于验收，真实界面点击不是本轮强制条件。

当前请求授权写交接文档，不表示启动这些开发任务。C21/C22 的暂缓状态、C9/C10 的暂缓状态、任务一已关闭的验收及小时级排查暂停均保留。C23/C24 已被 C1–C20 返工计划引用，接手时先看 [交接记录](READINESS_HANDOFF.md)，与对应负责人交接，不再另建一套实现。

## 给第二位开发者的直接任务书

用户计划把本文件交给另一位开发者。可以按本文开始工作，实际分工如下；此处覆盖下方较早快照中的 C24 中间态描述。本文档维护者不代为启动开发或终止其他人的任务。

| 编号 | 第二位开发者的动作 | 协作要求 |
| --- | --- | --- |
| C21、C22、C25 | 按本文步骤开发、测试并回交证据 | 建议 C21 → C25 → C22；独立分支/工作树，合入前核对 Webview/bridge 的同期改动 |
| C23 | 先确认 C1 负责人是否正在修改，再补尚未完成的部分 | C1 返工计划已包含此项；指定唯一代码负责人，不允许两边同时修改启动链 |
| C24 | 优先复核 C19 交付，补失败用例或遗漏 | 最新交接记录已报告 C19/C24 源码修复完成，这是开发方记录而非本次独立验收；不要从旧全局标志方案重做 |

可直接交给第二位开发者的指令：负责 C21/C22/C25 的实现与代码级验收，按本文件逐项提交。C23 先与 C1 负责人确认归属，未接手前不重复修改；C24 复验现有 C19 修复，仅对仍失败处补改。先读取最新交接记录和当前源码，保留同期改动，采用独立分支/工作树交付，不覆盖第一位开发者文件；共享文件变更合入后再跑相关回归。不要恢复 C9/C10、任务一或小时级排查。

## 状态与分工

本表区分既有问题证据与本次读取的现状，不对并行开发中的未完成文件作最终验收。

| 编号 | 使用影响 | 本次源码/记录观察 | 归属与依赖 |
| --- | --- | --- | --- |
| C21 | 附件等待确认、上行流停住、后加载模块无法结束请求 | CompanionBridge 的 ChildFrame 与 switch 仍缺四类回复；Webview 已等待这些回复 | 独立协议修复；与 C25 共用 main.ts，与 C22 共用 asset-result |
| C22 | 插件代码加载但图片/CSS 背景缺失 | prepare 只准备 graph entry/batch；materialize 统一写 .js；resolveAsset 未命中返回原 URL | 先保证 C21，随后补同步资源准备；不等于已改善的 C12 |
| C23 | 有随包/配置 Node，但干净机器可能无法启动 | host.start 仍调用 resolveNodeExecutable(log)，未传选定 Node | 已纳入 C1 启动收尾；交给同一负责人 |
| C24 | 用户自建 provider 被部署只读规则误锁 | 既有复现成立；本次 ProviderEditor 已出现 deploymentOwnedRoute 匹配，但静态 overlay 仍见旧标志，属于并行改动中间态 | C19 的同一个缺陷；等待整链更新并复验，不重复开发 |
| C25 | fetch(Request) 方法/头/体/取消丢失 | requestFetch 与 bridgeUpload 仍主要从 init 读取；普通 fetch 缺省 POST | 与 C21 先后合入 Webview 文件，独立补 Request 语义 |

> 本批执行结果（2026-11-17）见下方《实施与验收记录》：C21、C25、C22 已按本文实施并给出代码级证据；C23 按指示未处理；C24 只复验 C19 现有修复。

## 实施与验收记录（2026-11-17，本批执行）

本节记录本批实际改动、执行的检查与证据，不改变上文步骤与验收要求。执行顺序为 C21 → C25 → C22。

### C21　完成

- [companion-bridge.ts](../../apps/vscode/src/host/companion-bridge.ts)：`ChildFrame` 增加 `asset-result`（含可选 `assets`）、`upload-ack`、`upload-result`、`stream-uplink-ack`；stdout 入口按类型校验已知帧，未知/损坏帧记录诊断且不转发；四类回复原样转发 id/seq/status/body/error，`asset-result` 的 `uri` 与逐项 `assets` 经当前 `webview.asUri` 转换；companion 异常退出时发送 `transport-reset`，刻意停止的旧代次不再转发迟到帧。
- [companion/main.ts](../../apps/vscode/src/companion/main.ts)：`ParentFrame` 覆盖实际发送的 fetch-cancel、upload-open/chunk/end/cancel、stream-item-send/end-send、asset、log 等消息；stdin 入口校验帧类型与请求 id。
- [bridge.ts](../../apps/vscode/src/host/bridge.ts)：上传确认改为门控——下一块只在前一块被 fetch body 消费后再确认，单块在途；结束/取消/释放/关闭都会解除等待，响应先到时停止发送并取消 reader。
- [webview/main.ts](../../apps/vscode/src/webview/main.ts)：新增 `WebviewTransport` 统一持有 fetch/upload/stream/ack/asset 状态；`asset-result` 的错误会 reject 等待方，成功时先合并资源映射；`transport-reset` 与 `pagehide` 调同一 dispose，取消后的迟到回复不复活请求，所有 Promise 只结算一次。
- 测试：[companion-response.spec.ts](../../apps/vscode/tests/companion-response.spec.ts) 用真实 `CompanionBridge.start` 与受控子进程验证四类回复、reset 与“停止中的旧代次迟到帧不转发”；[bridge.spec.ts](../../apps/vscode/tests/bridge.spec.ts) 新增背压与提前响应两条；[webview-request.spec.ts](../../apps/vscode/tests/webview-request.spec.ts) 覆盖取消、关闭与资产等待；[transport-smoke.mjs](../../apps/vscode/scripts/transport-smoke.mjs) 对构建产物验证两块上行与半关闭。

### C25　完成

- [webview/main.ts](../../apps/vscode/src/webview/main.ts)：新增共用归一化 `normalizeRequest`，普通 fetch 与上传都用平台 `Request` 构造器；`Request` 输入继承 URL/method/headers/body/signal，`init` 按标准覆盖；相对路由固定解析到 Host 根；URL-only 调用改为标准 GET；初始已取消在读取正文前和发送首帧前各检查一次；无内容类型或二进制媒体类型（multipart、image/audio/video、octet-stream 等）的单次请求正文在发帧前明确拒绝，避免把字节当文本；流式 body 由载体补 `duplex`；上传体按块读取，不整文件读入内存。
- 调用方核对：RPC 显式 `POST`，client-hmr 事件流显式 `GET`（此前会被默认成 POST），上传 hook 显式 `POST`；无 URL-only 依赖 POST 的调用。
- 测试：[webview-request.spec.ts](../../apps/vscode/tests/webview-request.spec.ts) 18 条覆盖本文表格：URL/string+init、Request 继承、init 覆盖、GET/HEAD 不造正文、两种初始取消、init.signal 覆盖、二进制、流式中继、取消、重复回复、已消费正文、资产映射；构建产物由 transport smoke 覆盖。

### C22　完成

- [modules/src/index.ts](../../packages/client/modules/src/index.ts)：新增 `packageOf(url)` 与 `packageAssetReferences(packageName)`。后者枚举活动包 `lib/assets`，逐项经包自身 `./assets/*` 导出与 `require.resolve` 校验，返回与资源路由相同的、已排序的文档相对引用；不枚举未导出、目录、软链与非支持媒体。
- [bridge.ts](../../apps/vscode/src/host/bridge.ts)：`prepare` 为 graph 中每个包准备资源，逐项经 `registry.fetchBundle` 读取后写入 `<launch>/webview/assets/<hash>.<ext>`（保留扩展名，脚本仍走 bundles），整包成功后才提交映射；上限为每包 256 项、单项 2 MiB、每次启动 32 MiB；启动时清理本次未写入的旧文件；`asset` 帧在返回本包 bundle URI 的同时返回该包资源映射。
- [webview/main.ts](../../apps/vscode/src/webview/main.ts)：`loadBundle` 先取回并合并映射再执行脚本，准备失败即拒绝该模块加载；未映射的包资源引用按次记录一次日志，不用原 URL 冒充成功。
- 测试：[package-asset-bridge.spec.ts](../../apps/vscode/tests/package-asset-bridge.spec.ts) 覆盖 registry→物化→URI→映射（同名不同包、404 跳过、增量包、超限失败、旧文件清理）；[package-assets.client.spec.ts](../../packages/client/modules/tests/package-assets.client.spec.ts) 增加枚举与归属两条。
- 未交付：C22 的“目录图标 URL 物化”补充项本批未实现；未用真实构建的插件（图片 import、CSS background、split chunk）做端到端点击，构建预设的资源改写仍由既有包测试覆盖。

### C23　未处理

按指示未触碰启动链，归属仍按 C1 负责人协调。

### C24　复验通过（未改代码）

- `host/provider.ts` 生成的 overlay 写出 `deploymentOwnedRoute: <dsh.providerRoute>`；静态 [vscode.patch.yml](../../apps/vscode/profile/vscode.patch.yml) 只保留 `credentialOnboarding: false`，不再有全局只读开关。
- `ProviderEditor` 仅在 `provider === deploymentOwnedRoute` 时锁定；`ModelsSection` 把该值传到编辑器。
- 证据：ui-settings-models 13 文件 429 测试通过，含“非默认 route 名只锁部署路由、另一路由可编辑”“用户自建路由保留 URL/模型/发现”“旧 profile 覆盖被部署值替换”三条；`apps/vscode/tests/provider.spec.ts` 11 条通过。

### 本批限制与环境事实

1. `build:artifacts` 在开始构建前失败于缺失 Git 元数据（工作区无 `.git`），与既有记录一致；因此未生成全仓库产物，`build:check` 未运行。
2. 扩展自身 tsdown 构建成功（`lib/*.cjs`、`lib/webview.iife.js`），transport smoke 通过。
3. 完整 `companion-smoke.mjs` 未能启动：现有 `apps/vscode/runtime` 缺少 C1 要求的随包 pnpm（既有记录）；改指向工作区后，`packages/boot/plugin-manager/lib/index.js` 仍是旧产物（schema 仍为 `.min(1)`，源码已允许空数组）导致 config 校验失败，重建该产物同样需要 `build:artifacts`。该包不属于本批范围，未修改其源码或产物；C21 的 companion 往返证据来自 `companion-response.spec.ts` 的真实 `CompanionBridge.start` 分派。
4. 未重打候选 VSIX，未做真实 GUI、公司网关或模型请求；`gen-cordis-catalog` 仍因既有 `WorkspaceFileDiffOptions` 类型链接违规失败，服务目录未重新生成。

## 开工准备与顺序

1. 先读根与目标目录 AGENTS.md、[架构](../architecture.md)、[防御规则](../defensive-patterns/README.md)、[测试规则](../testing.md) 和最新交接记录。记录现有未提交改动，保留其他开发人员代码。
2. 与 C1/C19 负责人确认 C23/C24 是否已经被修复；已修只补针对性验收，不覆盖他们的代码。本文不是冻结源码快照，函数名与行号变动时重新追踪调用方。
3. 建议先完成 C21 的完整应答与关闭结算，再合入 C25 的 Request 归一化，最后完成 C22 的资源准备。C22 设计可先做，但动态资源测试依赖 C21。
4. 先补失败行为用例，再修改；每个 wire 类型、配置或 public API 变更同步更新两端和消费者。共享协议定义可集中在适配层，禁止靠重复的窄 union 长期维持不一致。
5. 使用临时 profile/home、临时插件和 mock 网关，不使用真实密钥或修改真实公司 workspace。测试子进程退出后清理临时资源，清理失败必须报告。

## C21：完整转发 companion 回复并结算等待

### 场景与修改入口

用户附加文件时，浏览器发送一块后等待 upload-ack；终端等双向流发送 item 后等待 stream-uplink-ack；异步模块等待 asset-result。WebviewBridge 已生成这些回复，但独立进程接收端遗漏分支，底层功能存在并不等于 VS Code 载体可用。

入口：[companion-bridge.ts](../../apps/vscode/src/host/companion-bridge.ts)、[companion/main.ts](../../apps/vscode/src/companion/main.ts)、[bridge.ts](../../apps/vscode/src/host/bridge.ts)、[webview/main.ts](../../apps/vscode/src/webview/main.ts)、[chat-view.ts](../../apps/vscode/src/view/chat-view.ts)、[host.ts](../../apps/vscode/src/host/host.ts)。

| companion 回复 | 必须保留 | 扩展侧处理 |
| --- | --- | --- |
| asset-result | id、成功 URI/错误 | 成功的 companion 本地路径经当前 Webview asUri 转换；失败转发 error |
| upload-ack | id、seq | 按原确认转发，不提前确认也不自行改序号 |
| upload-result | id、status、body 及现有错误表达 | 完整转发；请求 Promise 只结算一次 |
| stream-uplink-ack | id、seq | 转发到对应流的确认接收器，不混作下行 stream-item |

### 实施步骤

1. 对照 bridge.ts 生产者、main.ts 接收器列齐父→子、子→父消息。ParentFrame 的声明也要覆盖 fetch-cancel、upload、uplink、asset 等实际已传消息；不要只补运行 switch 而保留错误类型声明。
2. 在 ChildFrame 与分派中补上四类应答。若抽取共享协议，明确 URI 在 companion 端是本地路径、在 Webview 端是资源 URI，避免 ready 和后续 asset-result 转换次数不同。
3. asset-result 成功走与 ready assets 相同的 webview.asUri 规则，失败带原有可操作错误。Webview 的 assetRequests 当前只保存 resolve，需保存 reject/清理能力；handleHostFrame 不能继续忽略 frame.error。
4. 把 companion 退出、重启、Webview dispose/pagehide 接入统一清理：fetch/upload/asset Promise、上行 ack 等待和活跃流都必须结束；取消 reader/上行源、移除事件监听和 timer，清空对应 Map。不能只释放 ack 让 producer 误以为发送成功继续上传。
5. 处理取消与回复竞态：取消后的迟到 ack/result 不得复活操作，不得结算其他请求；重连时旧进程的 id/回复不能匹配新代次。需要代次标识时两端同步修改。
6. 保留背压：每块收到对应 seq 确认再继续，不缓存无限块。消息解析在进程 wire 入口做必要校验；未知/无效回复应有明确处理，不静默留下已知请求等待。
7. 如需超时，用已有配置或部署可配置项表达；不要靠新增隐藏硬编码 timeout 掩盖漏转发。stdout 仅传协议 JSON，诊断沿既有 log 帧或 stderr。

### 必须补的测试

现有入口：[bridge.spec.ts](../../apps/vscode/tests/bridge.spec.ts)、[host-lifecycle.spec.ts](../../apps/vscode/tests/host-lifecycle.spec.ts)、[transport-smoke.mjs](../../apps/vscode/scripts/transport-smoke.mjs)、[bridge-upload-smoke.ts](../../apps/vscode/scripts/bridge-upload-smoke.ts)。建议新增 companion-response.spec.ts，明确经过实际 CompanionBridge.start 的 stdout 分派；这是拟新增文件，不是已有通过用例。

1. 用 fake child/受控进程让四类真实回复经过分派，断言 Webview 接到的 id/seq/status/body/error 不丢失、资源成功 URI 经过 asUri。
2. 附件至少传两块及结束帧，确认顺序和最终结果；覆盖上传中取消、服务器失败、子进程退出、dispose、迟到重复回复。
3. 上行流至少两个 item 和 half-close，确认背压、取消及错误结束；保留下行模型 stream-item/stream-end 回归。
4. 动态 chunk 成功/缺失都必须结束等待，不能测试只断言 postMessage 被调用而不等待浏览器 Promise 结算。
5. smoke 必须经 companion 适配器完成至少一次往返，并用断言与失败退出码检查结果。现有直接向 VM 注入 ack、直接创建 WebviewBridge 的 smoke 可以保留，但不能作为本项完成证据。

完成标准：附件、上行流、动态模块均能通过独立 companion 往返；失败/取消/关闭有确定结果且无残留等待。不能只凭四个新增 case 声明通过。

## C25：保留标准 Request 与 init 的语义

### 场景与修改入口

插件可能调用 transport.fetch(new Request(url, {method:'PUT', headers, body, signal}))。当前 requestFetch 只读取 input 的 URL，其余字段读 init，因而会变成无头/无体 POST；初始已取消时 reject 后仍可能发帧。bridgeUpload 的相同签名也需统一检查。

入口：[webview/main.ts](../../apps/vscode/src/webview/main.ts) 的 requestFetch/bridgeFetch/bridgeUpload/bodyStream；两端消息见 [bridge.ts](../../apps/vscode/src/host/bridge.ts) 和 [companion/main.ts](../../apps/vscode/src/companion/main.ts)。先检索所有 transport.fetch 与上传 hook 调用，明确既有 URL-only 调用是否依赖 POST 默认，不能盲目改默认导致 Connection 回归。

### 实施步骤

1. 提取一个被普通 fetch 与上传共用的归一化步骤，明确输出 URL、method、headers、body 来源和 effective signal；不在两个函数内重复写部分逻辑。
2. Request 输入继承其 method/headers/body/signal，再按 Fetch 的 init 覆盖规则处理。headers 覆盖不是任意逐项合并，显式空值/省略/undefined 按选定标准语义区分；不要简单以所有字段的 ?? 模拟完整 Fetch。
3. URL/string 输入与相对路径按当前 Host 路由体系解析，不能拿 vscode-webview origin 当公司网关地址。优先复用原生 Request 构造/标准行为；若受相对 URL 或浏览器环境限制，用小范围适配并为差异补测试。
4. 对 URL-only 的既有 POST 约定作显式决定：优先在旧 RPC 调用方补明确 POST，再让标准 fetch 默认 GET；若需保留内部兼容模式，把它与标准 Request 分开命名和说明，不能让 PUT/GET Request 都被改成 POST。
5. 正文不凭 Request.body 存在就猜为文本：明确普通请求允许的表示及二进制/流如何走上传 carrier。保持编码与 Content-Type 一致，FormData 不手写缺少 boundary 的头；GET/HEAD 不制造 body。不支持的类型在发消息前给明确错误。
6. 使用原生 Request 归一化时核查 bodyUsed、locked stream、clone、浏览器/Node 的 duplex 差异；避免为取消或归一化将大文件全文读入内存。Request 的 body 消费方式保持可解释，不能为实现方便静默吞掉第二次读取错误。
7. effective signal 在读 body 和发第一帧之前检查；初始已取消时直接 AbortError、零 fetch/upload-open 消息。中途取消发一次取消帧，移除本地监听和等待，停止 reader；init.signal 覆盖与 Request.signal 继承都需测试。
8. 结合 C21 处理确认等待中的取消与 companion 关闭。测试取消后没有继续发送 chunk/end，也不能因为释放 ack 而继续读完整文件。异常回复也要清理 Map 和 listener。

### 必须补的测试

建议新增 webview-request.spec.ts（拟新增），复用实际 Webview 源码的受控宿主；同时保留 [detail-image.spec.ts](../../apps/vscode/tests/detail-image.spec.ts) 和 transport smoke 的回归。不要只运行复制出的归一化函数。

| 输入/动作 | 必须断言 |
| --- | --- |
| URL/string 配合显式 init | 既有 RPC 行为保留，方法/头/体与入参一致 |
| PUT Request，含头和文本体，省略 init | Host 收到 PUT、对应头、相同正文 |
| Request 加 init.method/headers/body | 按标准覆盖，不错误合并或同时消费两份 body |
| GET/HEAD Request | 没有伪造 POST 或正文 |
| Request.signal 已取消 / init.signal 已取消 | 返回 AbortError，零首帧 |
| init.signal 覆盖 Request.signal | 仅有效信号控制请求，监听及时清理 |
| 二进制/流上传 Request | 字节一致，分块背压保留，不丢 Content-Type |
| 传输中取消、reply/abort 竞态、已消费正文 | Promise 只结算一次，错误明确，无继续发送与泄漏 |

完成标准：同一请求使用 URL+init 或等价 Request 时，在 Host 得到等价请求；标准不支持的情况显式拒绝。C25 测试通过不代表 C21 已通过，最终至少一例须经过 companion。

## C22：同步资源解析之前准备插件资源映射

### 场景与修改入口

插件 executable entry 到达不等于图片可用。模块的 require.asset 和 stylesheet 生成的 url() 需要同步返回可用字符串；当前未准备的 plugins/<package>/assets/<revisioned-file> 返回原引用，在无 HTTP 路由的 Webview 不能加载。C12 的 detail-file 二进制只用于详情图片，不能拿其授权替代包 exports。

入口：[bridge.ts](../../apps/vscode/src/host/bridge.ts) 的 prepare/materialize、[companion-bridge.ts](../../apps/vscode/src/host/companion-bridge.ts) 的 ready/asset-result、[webview/main.ts](../../apps/vscode/src/webview/main.ts) 的 resolveAsset/loadChunk、[模块注册表](../../packages/client/modules/src/index.ts)、[资源定义](../../packages/client/modules/src/assets.ts)、[客户端模块系统](../../packages/client/modules/src/client/system.ts)、[构建预设](../../packages/client/tsdown.client.ts)。

### 实施步骤

1. 用最小插件 fixture 包含一个图片 import、一个 CSS background、一个 split chunk 引用图片。核对构建实际输出的资源引用，沿 require.asset 和 CSS 注入时序确定映射必须准备的时间；不能通过最终 DOM 扫描替代同步 require.asset 的返回。
2. 复用 registry.fetchBundle 和 active-package/exports 规则作为最终读取校验。若现有 graph 没有资源清单，在拥有资源信息的构建/registry 层增加明确可枚举的引用清单或准备服务，完整更新所有消费者与文档；不要在 VS Code 侧扫描任意 node_modules 文件或用正则从压缩 JS 猜所有资源。
3. 最小方案可在启动时准备当前激活包声明的全部支持资源：清单中每项经 registry.fetchBundle 验证后写入本次 launch 目录，加入 boot assets map。控制总数/大小/并发并使用可配置部署参数；不能无界读入全部包数据。
4. 将脚本与图片的 materialize 分开处理 MIME/扩展名。图片按现有 packageAssetMediaType 与允许扩展落盘，不能写成 .js；脚本仍沿脚本路径。保留 revision 引用作为 key，不能按 basename 合并两个包的同名图。
5. ready 发出前准备映射；loadChunk 加载新模块前也必须保证该模块资源映射已经合并到 Webview。若采用增量映射，扩展协议携带资源 map，由 companion 做 URI 转换，浏览器应用 map 后才执行脚本/工厂/样式，禁止边执行边异步补图。
6. 保持 require.asset 同步。对已声明但准备失败的必要资源，在执行依赖代码前给明确错误；其他不属于该载体的引用按已有文档规则处理，不可用原 URL 静默伪装为成功。
7. localResourceRoots 只允许本次必要输出目录，沿现有 Webview URI/CSP 访问；拒绝未导出、未激活、越界、编码穿越、不支持媒体和无效 SVG 等原规则禁止资源，不放宽网络策略。
8. 本地文件化会失去 HTTP 响应 CSP 等头部保护，必须评估 SVG 在 Webview 的实际使用方式，保留等效脚本禁用与访问限制；不能只检查 MIME 就声称保留全部 SVG 保证。
9. 清理按当前 launch 生命周期和资源所有权进行。旧窗口仍使用的文件不能被另一窗口删掉；重启/构建后新 revision 生成新映射，过期回复不能污染当前代次。复用 C8，不引入 C9 的 home 迁移。

### 目录图标补充

Discover 的 HTTP(S) 图标直写 img.src 会被当前 CSP 阻止，这是 C22 相关场景。受控内网目录可立即使用解析器已支持、解码后最多 32 KiB 的内联图片；若要支持 URL 图标，另走有目标限制、超时、大小、MIME 和取消控制的 Host 物化，再给 Webview URI。不能开放 img-src 到任意网络，也不能将目录外链图标混入包 exports 授权。此补充是否交付需在该批明确，不可悄悄以通用占位符当作图片已支持。

### 必须补的测试

复用 [assets.client.spec.ts](../../packages/client/modules/tests/assets.client.spec.ts)、[package-assets.client.spec.ts](../../packages/client/modules/tests/package-assets.client.spec.ts)、[bridge.spec.ts](../../apps/vscode/tests/bridge.spec.ts)、[webview-cache.spec.ts](../../apps/vscode/tests/webview-cache.spec.ts)。建议新增 package-asset-bridge.spec.ts（拟新增），覆盖包 registry→物化→companion URI→同步 resolver 完整路径。

1. 图片 import 与 CSS url() 在执行前得到正确 Webview URI；落盘内容/扩展/MIME 匹配，不把图片当脚本加载。
2. split chunk 首次加载需要的图片在 chunk 执行前可同步解析；首次 ready 和后续加载均经过 companion。
3. 作用域包、相同 basename、多目录、编码字符、新 revision/重启不串图；旧窗口文件不被新窗口清理。
4. 未导出/不激活/不存在/目录/路径穿越/不支持媒体/SVG 不安全路径拒绝；不能直接从磁盘绕过 registry 的拒绝。
5. 资源准备失败、数量/字节超限、取消与进程退出有错误结算且无半成功映射。C12 的详情图片仍能加载，Blob URL 释放逻辑不受破坏。

完成标准：最小插件的图片 import、CSS 背景和 split chunk 资源均有同步可用映射，权限校验与生命周期可验证；不能只证明文件写到了磁盘。

## C23：统一首次预检与实际启动的 Node

归属 C1，先与其负责人协调。入口：[host.ts](../../apps/vscode/src/host/host.ts) 的 nodePath/start/createBridge、[companion-bridge.ts](../../apps/vscode/src/host/companion-bridge.ts) 的 resolveNodeExecutable/start、[runtime-layout.spec.ts](../../apps/vscode/tests/runtime-layout.spec.ts)、[host-lifecycle.spec.ts](../../apps/vscode/tests/host-lifecycle.spec.ts)。

1. 初始 host.start 预检传入实际 nodePath；最小修法是 resolveNodeExecutable(this.log, this.nodePath)，不能另写一套选取算法。核对重复解析若有变化风险，则在本次启动解析一次并向真正 spawn 传递结果。
2. 保持设置、环境、随包路径及 fallback 的已声明策略一致；无效显式配置是否允许回退以现有支持规则为准，若要更改须写清对外行为和升级影响。
3. 更新诊断和可操作错误，指向包内运行时/配置，不笼统要求同事安装系统 Node。pnpm 生命周期环境与实际 Node 同步，但不得覆写用户其他环境。
4. 测试系统 PATH 无 Node/旧 Node、有配置 Node、有随包 Node、DSH_VSCODE_NODE、无效候选与所有候选均不可用。至少一例经过 host.start 的早期预检再到 spawn；直接 companion-only smoke 会绕过原缺陷。

完成标准：有效随包 Node 时不被 PATH 缺失挡住；无有效运行时明确失败，诊断与实际进程一致。C1 负责人已完成则登记其证据并复验，无需重复改。

## C24：复用 C19 修复，只做跨层收尾

问题是部署归属被全局 boolean 扩大到所有 declared pi-ai 路由。具体步骤与测试以 [C1–C20 开发交接的 C19/C24 部分](C1_C20_ACCEPTANCE.md) 为准，不在此建立第二份实现方案。

1. 等 C19 一批文件完成后确认 deploymentOwnedRoute 从真实 dsh.providerRoute 经动态 overlay、Host schema、描述/注入、store、ModelsSection 到 ProviderEditor 全链传递；静态 overlay、旧类型和文档不残留旧全局开关。
2. 本次观察仅表明 ProviderEditor 正在改，不能只凭一个比较表达式宣布完成；检查非默认 route 名及 deepseek 模式。
3. 回归公司路由只读且指向真实配置 owner；用户 route 的 URL/模型列表可编辑、可发现/添加，旧配置与 key 不丢失；公司模型发现选择写回的 owner 仍按 C1–C20 首次配置步骤衔接。
4. 用真实 ModelsSection/store 组件用例复验既有三个失败断言，不只传 deploymentOwned=true 单测“只读属性存在”。

完成标准：C19/C24 同一份证据关闭，不把本交接文档当成修复，也不重复计算两次完成量。

## 构建、验收与回交

这些是接手开发者待执行要求；本次只写文档，没有运行以下新增行为测试或构建。

1. 每项跑所改包定向测试与类型检查。扩展 tests 从 apps/vscode 目录使用其 test/typecheck；根 Host/Client 使用根 Vitest 配置与对应文件过滤。新增建议文件只有实际创建并执行后才有测试信用。
2. 集成修复后 build:artifacts，再 build:check（或总 build）；按现有脚本准备 runtime、打候选 VSIX，记录 SHA-256。不得用先前旧安装包或 stale lib 作为本次源码证据。
3. 使用候选解压目录、临时 profile、受限 PATH，完成独立启动、附件多块上传、ack 上行流、动态 chunk/图片/样式、fetch(Request) 与关闭取消的代码级冒烟。需要启动应用时遵守仓库 dsh profile 启动规则，测试夹具按既有声明的 subprocess launcher 执行。
4. 不要求真实公司 key；mock/隔离网关可以验调用链，真实 API 未运行须写未验证。真实 GUI 未运行单列边界，不作为本轮代码验收阻塞。
5. 新配置字段、共享协议、资源准备服务与失败保证更新 owning README/JSDoc、schema、必要生成物及 model-visible snapshot。运行适用文档检查，检查本地链接和末尾换行。
6. 回交每项：用户触发步骤、原失败证据、修改文件/行为、测试命令/退出码、候选包证据、残留限制及下一步。更新本文件状态与 [交接记录](READINESS_HANDOFF.md)，保留暂缓任务及他人运行任务，不把历史测试结果改写成新版本通过。

整体验收关注“同事能完成的操作”，而非新增了多少 switch 分支：附件请求可完成/可取消，上行流有背压与结束，追加插件资源在执行前可用，标准 Request 不丢信息，随包 Node 能启动，自建 provider 不被误锁。缺任何一条就明确对应编号及阻塞，不声称 VS Code 全功能交付。
