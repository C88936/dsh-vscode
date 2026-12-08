# C1–C25 统一代码验收与剩余开发清单

> 当前复核入口为 [C1–C25 产品验收复核](C1_C25_PRODUCT_ACCEPTANCE.md)（2026-11-18），包含更新后的共享 Host、实际候选包和本轮独立检查。本文保留前次验收证据；下方旧候选摘要、14/9/2 统计及“C9/C10 未做”不是当前判定。

> 后续更新（2026-11-18）：本验收是 2026-11-17 的独立记录，其“当前候选 VSIX”一节（`1f04c4c0…`）与部分残留在后续开发轮次中已被处理。当前候选为 `apps/vscode/dsh-vscode.vsix`（257,244,974 字节，35,933 条目，SHA-256 `e087eebeaa8bebf433fbc40166aa60f3bed24cee7a1425f7049b8701965e0d97`），解包在仓库外验证通过。已实施：R5、R7；R6 的资源全量成功/可见失败、可配置上限、枚举失败可见、单条 combo 与多包批次的包归属，以及 R6.6 的“远端图片按内容策略拦截并显示 alt 占位”（[DEPLOY.md](DEPLOY.md) 记录该策略）；R2.3/R2.5/R2.1/R2.6、R2.2 的 store 预检与 R2.4 的本地导入策略；R4.1/R4.2（Host 链集成）/R4.3（占位阻断）/R4.4/R4.5；R1.1、R1.2 的“停机前二次确认 + 冻结页面”、R1.3 的 Host 查询与页面重建后采纳；R3.1 的页面本地修复入口与 R3.2 的后端语义；R8 的统一构建、独立运行时、候选包与文档对账。仍未完成：R1.2 的应用内准入、R1.4、R2.2 的真实离线 fixture、R4.3 的 UI 一半，以及真实公司网关/GUI/双窗口验证。逐轮证据见 [ROUND12](C1_C25_DEVELOPMENT_ROUND12.md) 至 [ROUND34](C1_C25_DEVELOPMENT_ROUND34.md)。C9/C10 维持暂缓。

验收日期：2026-11-17（Asia/Shanghai）。范围：公司纯内网 VS Code 中的 DSH 使用路径；依据当前源码、两批开发汇报、当前候选 VSIX 和本轮独立测试。本文是本次统一验收记录；[C1–C20 旧验收](C1_C20_ACCEPTANCE.md)、[实现报告](C1_C20_IMPLEMENTATION_REPORT.md)、[C21–C25 交接](C21_C25_DEVELOPMENT_HANDOFF.md) 保留其各自历史和实施说明，不以旧表中的“完成/未做”替代本次结果。

## 结论与验收口径

整批暂不验收为“已完成、可交付”。25 个编号中，14 项在表列限定范围内通过代码评估，9 项部分符合但有具体残留，2 项为既有决定暂缓、确实未实施。C24 是 C19 的重复归属发现，按编号列出，但不能当作第二份独立功能统计工作量。

“通过”表示对应窄问题的修改方向、调用链与本轮证据符合要求，不表示全部公司部署场景已验证。“部分符合”表示已做的有效改动予以认可，同时原要求中仍有代码缺口；不因为没点 GUI 就判为未完成。真实 GUI、真实公司 API 和双窗口实机操作均不是本轮强制条件，也不能伪装成已运行。

最重要的交付阻塞是当前候选包落后于公司首次配置源码：虽然包含 C21/C22/C25 和随包工具，却缺少新增的 Configure Company Endpoint、未选模型启动占位与 set-provider-model 写回。现有候选不能代表当前整套源码。源码还存在已复现的 transport 关闭后新请求悬挂、读正文时取消不及时、资源数量截断、prepared 指纹未覆盖实际代码等残留，详见后续步骤。

本轮未修改产品实现，没有开始补开发，没有恢复 C9/C10 或小时级排查，也没有重开任务一。

## C1–C25 逐项验收

| 编号 | 已做部分是否符合 | 尚未完成或限定条件 | 后续工作 |
| --- | --- | --- | --- |
| C1 | 通过：安装根解析随包 pnpm、ProfileContext 注入、准备与出包检查存在；当前 VSIX 确有 Node/pnpm/Office 记录 | 当前包不能代表最新公司配置源码；未新跑干净机器独立启动 | 按 R8 重建并对候选产物复验；不再沿用第二批的“当前 runtime 缺 pnpm”判断 |
| C2 | 通过：VS Code overlay 关闭公共 registry 探测，未改全局默认 | 此开关不等于关闭所有插件网络请求 | 保留 disabled-probe 测试；需要启用 market 时执行 R10 |
| C3 | 通过：模块挂载拒绝归档，指向 bundle 安装，保留普通模块入口 | 归档安装是另一条 Plugins 页路径 | 保留 plugins.spec 回归，无需重做 |
| C4 | 通过（有界）：嵌套活动条件未命中可回退、数组/null/非法 target/最终文件检查已补 | 不支持完整 Node exports；顶层 exports:null 的拒绝是已披露差异 | README 明确支持范围；未来需要通配子路径再复用完整 resolver，不把本项称为完全等同 Node |
| C5 | 部分符合：文件变化与开关差异分开、横幅、失败回抛和已观察 busy 拒绝均有效 | companion 内 turn/包操作不可见；pending 仅在 controller 内存，页面重建不能证明可恢复 | R1：Host 活动查询、受控重启和待生效状态重建 |
| C6 | 部分符合：原生文件/目录选择、inspect 与 prepared 展示、后端再次检查已有 | 普通/手输本地包仍可走非 offline 安装；未形成目标机器空 store 可使用的离线闭包交付 | R2：明确本地导入的离线政策、闭包载入与预检 |
| C7 | 通过：只清显式 retired，暂不可读的用户 bundle 选择保留 | 跨窗口清单写入仍归 C10 | 不复原旧删除逻辑；C10 实施时统一协调 |
| C8 | 通过：每激活独立 launch 目录，限定层级清理，profile/会话保持持久 | 不等于多窗口共享状态已协调 | 保留 C22 资源在同一 launch 目录的所有权规则 |
| C9 | 未做、暂缓 | 多窗口持久数据归属未定义/实现 | R9 给出可执行方案；本轮不擅自实施 |
| C10 | 未做、暂缓 | 无跨窗口插件保存/运行状态协调和维护互斥 | 在 C9 数据归属落定后按 R9 实施 |
| C11 | 部分符合：ChangeRecovery 区分事实，离线 repair Remote 与页面动作存在 | repair 只证明 manifest 版本，不证明模块可加载；file/link/git 等无精确记录版本会被拒绝，未形成完整本地公司包恢复闭环 | R3：按来源提供可达修复，诊断与加载验证分开 |
| C12 | 通过（详情图片范围）：binary、MIME、Blob 回收及 carrier origin 白名单已接通 | 固定 5 MiB、失败 alt 占位、market 实跑无证据；不覆盖 C22 | R10 统一可配置上限及失败体验；不重开“仍是纯文本桥”的旧问题 |
| C13 | 通过（默认组合）：空 CDN 源关闭未安装详情外联，返回 unavailable | 可选 market 的 repository 回退未做内网封闭 | 默认不启用该可选组合；启用前按 R10 禁用/限制外链 |
| C14 | 部分符合：prepared v1、lockfile/依赖描述校验、操作层身份与安装自带包拒绝、期望值重读已有 | fingerprint 只覆盖 manifest+record；代码变化不影响它；offline proven 不证明 pnpm store；新名字包的管理行仍未在 pnpm 前全面检查 | R2：完整内容绑定、预检与离线闭包，不以元数据相等保证文件未换 |
| C15 | 部分符合：公司默认、URL/可选 key 配置命令、空 model 启动、发现候选写回源码已连通 | 当前 VSIX 不含这套入口；写 Global 不检查 workspace 覆盖；无 key 仍被 companySetupStatus 算 missing；占位模型只有声明、未见推理提交门禁 | R4 与 R8：有效设置写回验证、占位阻止提交、打包最新流程 |
| C16 | 通过（凭据状态与错误语义）：清 key、当前 provider 诊断、URL userinfo 拒绝/脱敏、保存/启动失败区别符合要求 | 其他凭据来源未检查已明确提示；companion 重启安全仍受 C5 限制，候选包部分文案落后 | 保留现有修改；随 R1/R8 收尾，不要求猜测密钥来源 |
| C17 | 通过（参数声明）：容量字段写入并校验正整数，未设置沿用适配器默认 | 默认不是公司模型实际能力；无长上下文/工具/中断真实网关验证 | 部署时填已确认参数，按 R10 补可控网关用例 |
| C18 | 通过：发现目标/序号/卸载失效与候选清空逻辑存在，模型组件测试通过 | 跨到配置保存的有效值检查仍缺，不属于发现响应过期修复本身 | 保留组件回归；R4 补发现→选择→保存→有效配置整链 |
| C19 | 通过：实际 route 身份经动态 overlay 到编辑器，只锁公司 route | 不代表公司模型切换入口已进入当前 VSIX；默认 agent 模型仍由部署层拥有 | 沿当前部署 owner 完成 R4/R8，不再复制另一个 owner |
| C20 | 部分符合：启动绑定根、根变化监听、受控重绑与移除后拒绝依赖命令有效 | 重绑复用的 busy guard 在 companion 下仍看不到 turn/包操作 | 与 R1 同批补 companion 活动协调；多根第一根策略可保留 |
| C21 | 部分符合：四类应答、URI 转换、异常退出 reset、迟到帧处理已有，真实 CompanionBridge 分派测试通过 | dispose 后新 fetch/asset 等仍可登记等待但 send 丢弃；已复现 fetch 悬挂；刻意停止只丢旧回复，需明确同页等待的结算路径 | R5：关闭状态入口拒绝、统一清理、跨代次与停止测试 |
| C22 | 部分符合：注册表枚举、fetchBundle 读取、保留图片扩展、启动/lazy 映射已实现 | 257 项只映射 256 并继续；非 2xx 跳过；启动资源失败只记 log；resolver 返回原引用；固定限制不可配置；目录 URL 图标未交付 | R6：完整/失败状态、同步使用前拒绝、可配置上限及图标路径 |
| C23 | 通过：host.start 已传 this.nodePath 给首次预检，与 companion 使用相同选取规则 | 第二批“未触碰”是分工事实，不是当前仍未修复；C1 批已修 | 保留首次 host.start、随包/配置 Node 与 PATH 缺失回归 |
| C24 | 通过：同 C19 route 身份修复；自建 provider 模型与编辑/发现恢复 | 与 C19 共用修复，不能重复算两次独立功能 | 只复验，不再另改全局标志 |
| C25 | 部分符合：Request/init 标准归一化、默认 GET、取消前检查、上传分块有效 | await request.text() 期间没有取消 reader；dispose 后新请求同 C21 会悬挂 | R5/R7：正文读取的 abort/reset 结算和回归 |

统计：通过 14（C1、C2、C3、C4、C7、C8、C12、C13、C16、C17、C18、C19、C23、C24）；部分符合 9（C5、C6、C11、C14、C15、C20、C21、C22、C25）；暂缓 2（C9、C10）。通过项也保留表中限定条件。

## 本轮独立证据

### 已运行检查

| 检查 | 本轮结果 | 结论边界 |
| --- | --- | --- |
| apps/vscode Vitest | 27 文件、246 测试通过，exit 0 | 当前源码层回归，不代表当前包含最新源码 |
| apps/vscode tsc | exit 0 | 扩展类型检查 |
| client-modules Vitest | 5 文件、217 测试通过，exit 0 | 资源注册表和模块机制 |
| ui-settings-models Vitest | 14 文件、441 测试通过，exit 0 | 包括公司 route 和模型选择组件 |
| 插件管理定向批次 | 5 文件，416 通过、2 失败，exit 1 | manager.spec 的两个真实 Git/pnpm 场景 5 秒超时；不能写全绿，也未判定为确认的生产缺陷 |
| client-modules tsc | exit 0 | 模块包类型检查 |
| 既有 lib 的 transport smoke | exit 0 | 构建载体已支持基本 Request/GET/取消/两块上行/上传；该 lib 仍落后于最新公司 setup，不能替代全套新构建 |

插件管理批次实际选择：local-bundle.spec.ts、tools.spec.ts、manager.spec.ts、manager-store.client.spec.ts、registry-probe.host.spec.ts。失败项为 installs github:acme/connected through real Git and pnpm with private repository SSH fallback，以及 offers approval for a real git-hosted package pnpm refused to prepare。未增加 timeout、未跳过、未修改测试取得通过。

四个 Vitest 批次合计 51 文件、1,320 通过、2 失败（1,322 个测试）；探针、tsc 和 smoke 不计入此测试总数。所有本轮启动的 runner 已结束。

日志和原始结果：仓库 .tmp/c1-c25-acceptance/ 下的 extension-tests.log、modules-tests.log、models-tests.log、manager-focused.log、extension-tsc.log、modules-tsc.log、built-transport-smoke.log、artifact.json、source-hashes.json。本次未跑总 build、build:check、runtime:standalone、安装或真实网关，不将开发方以前的执行记为本次执行。

### 新复现与源码确认的残留

| 证据 | 实际结果 | 不能声称的保证 |
| --- | --- | --- |
| 导入当前 WebviewTransport，dispose 后调用 fetch，100 ms 观察后主动 abort 清理 | pending，零发送帧 | “关闭后所有调用都会及时拒绝” |
| 当前 fetch 读取一个尚未结束的 text/plain ReadableStream，再 abort | 100 ms 后仍 pending；关闭正文源后才结束 | “正文读取中取消立即完成” |
| 调用当前 WebviewBridge 资源物化方法，注册 257 个 1 字节资源 | 映射 256，第 257 个没有映射，仅日志提示 | “整包资源成功才允许继续，超限明确失败” |
| 当前 readPreparedBundle：生成有效 prepared 目录，添加并修改 index.js，manifest/record 不变 | 前后 offline 均 proven，fingerprint 相同 | “inspect 后代码变化必然被指纹发现” |

探针只操作临时目录和内存，不发真实 HTTP/模型请求；正文等待探针随后主动关闭源、请求随后主动取消，避免留下后台任务。探针 exit 0 表示执行完成，被测行为仍为上表缺陷。脚本在 .tmp/c1-c25-transport-probe.mjs、.tmp/c1-c25-assets-probe.mjs、.tmp/c1-c25-fingerprint-probe.mjs；输出保存到本轮日志目录。

额外源码确认：manager-store 的 pendingRestart 是 controller 私有 Map，初始化 store 时为空；未见页面重建后的 Host 重建/持久恢复。C15 的 configureCompanyEndpoint 和 answerSetProviderModel 写 ConfigurationTarget.Global，未比较写后 effective settings；workspace 中已有同名设置时全局新值可不生效。上述两点是源码结论，不冒充本轮实机点击复现。

## 当前候选 VSIX 审核

检查对象：[dsh-vscode.vsix](../../apps/vscode/dsh-vscode.vsix)，文件大小 256,915,813 字节，SHA-256 为 1f04c4c0da1dbe9c93d71bbb0e6d0d5f8f089a00e51052fdf4ec99c4c9588527；ZIP 有 35,921 个条目。它与 C1–C20 报告的候选哈希一致。

本轮独立读取 ZIP 目录、包内代码和 source map，没有通过重新构建改变候选。包内 standalone 记录包含 Node v24.19.0、pnpm 11.28.5、Office payload；pnpm.mjs 确实存在，plugin-manager 产物已接受空 detailNpmFileSources，client-modules 产物已有 packageOf/packageAssetReferences。扩展含 transport-reset，webview 含 normalizeRequest，companion 引用的 bridge 分片存在且已有资源准备逻辑。因此第二批报告的“当前 runtime 缺 pnpm/仍是旧 min(1) schema”不能继续作为当前阻塞。

但“包内 lib 等于工作区 lib”不等于“包内 lib 等于当前源码”：两者哈希相等时，lib 本身仍可能旧。source map 对比发现 provider.ts、settings.ts、chat-view.ts、extension.ts、webview/main.ts 与当前源码不同；env.ts/diagnostics.ts 也有差异。包内 extension 没有 configureCompany/set-provider-model/unconfigured model 相关能力，而当前源码已有对应实现。相反，companion-bridge.ts、companion/main.ts、bridge.ts 的映射与当前读取源码相同，不能把整个第二批都误判为没打进包。

候选结论：有真实可读的组合产物，且多项修复已包含；最新公司首次配置/发现后选用模型路径未全部进入候选，暂不接受为本轮最终包。开发方报告的 build:artifacts 8/8、build:check 2/2 和解包 smoke 作为历史证据保留，不能证明随后新增源码已构建。合成构建标记 0000000 不是实提交，本轮不伪造 Git 元数据解决此问题。

## 剩余部分怎么做

以下是开发任务，不是本轮已实施。先修影响实际使用的缺口，再统一构建；每项先补能暴露当前失败的回归用例，保留其他人的有效改动。

### R1：companion 活动查询与 pending 状态（C5/C20）

入口：[extension.ts](../../apps/vscode/src/extension.ts) 的 RestartActivityMonitor/guardedRestart、[companion-bridge.ts](../../apps/vscode/src/host/companion-bridge.ts)、[companion/main.ts](../../apps/vscode/src/companion/main.ts)、[manager-store.ts](../../packages/client/ui-plugin-manager/src/client/manager-store.ts)。

1. 由 companion 读取实际 Agents、terminals、package operations，提供带请求 id/代次的 Host 活动查询或订阅；扩展不能把 context===undefined 当“无工作”。查询失败/超时显示未知并拒绝破坏性重启，不返回空 busy。
2. 把最后一次确认与停机的时序放在拥有进程状态的 Host 中协调；仅先查一次再异步停机仍可能有新 turn 进入。阻止停机窗口内新任务，明确等待/拒绝，而非任意杀掉运行中的包操作。
3. 保存已加载运行代次、bundle 文件变化与开关差异；页面重建向 Host 重新取待生效状态。若持久化必须与 profile/运行代次绑定并按仓库兼容性规则做，不能靠 localStorage 猜状态。
4. 覆盖 companion 正在 turn、包安装、终端运行、查询失败、页面重建、替换→开关往返、成功重启/失败重启。C20 重绑复用同一门禁，不再单独实现。

### R2：离线本地包真正闭环与内容绑定（C6/C14）

入口：[local-bundle.ts](../../packages/boot/plugin-manager/src/local-bundle.ts)、[plugin-manager index.ts](../../packages/boot/plugin-manager/src/index.ts) 的 inspect/installBundle/checkPreparedExpectation、[插件页 controller](../../packages/client/ui-plugin-manager/src/client/manager-store.ts) 及准备/部署说明。

1. 将“清单和 lockfile 一致”“包内依赖文件存在”“目标 pnpm store 已备齐”“模块可加载”分成独立状态。现有 offline proven 至多证明元数据校验，不能作为完整离线安装承诺。
2. 复用随包 pnpm 的离线 store 准备/导入机制；定义带锁定记录和完整物料的 prepared 交付格式，安装前加载/校验目标 store。以空 store、无网络、仓库外临时 profile 完成一个含传递依赖的真实本地安装 fixture，再声明离线支持。
3. 绑定 inspect 到实际安装内容：归档可绑定全归档 digest；目录先生成确定文件清单并对脚本/入口/依赖字节求 digest，或复制到不可变暂存物后检查和安装同一份。重读 package.json 与 record 的 digest 不能防止正文变化。复验同路径只改 index.js/脚本/依赖文件、版本不变也必须发现。
4. 在 VS Code 的本地导入路径明确离线策略，手输目录/归档同样执行；未证明完整时拒绝或让用户显式选择已配置内网源，不能静默访问默认公网 registry。保持普通 DSH carrier 所需在线能力，不全局改坏安装器。
5. 在运行 pnpm/脚本前检查候选 bundle 管理行与安装自带包所有权；新名字包若引入管理服务也不能只靠旧包名保护。无法安全预检的包应明确拒绝该替换方式。
6. 保留审批、兼容性、原启用状态和恢复事实。补 hostProvided/peer 实际可满足性检查，不能只接受包自报 hostProvided；缺源拒绝必须发生在有效 profile 被改坏之前。

### R3：把修复动作覆盖到公司包来源（C11）

入口：[repairBundle/repairLocked](../../packages/boot/plugin-manager/src/index.ts)、[tools.ts](../../packages/boot/plugin-manager/src/tools.ts) 与 Plugins 页修复呈现。

1. 保留 --offline --frozen-lockfile 的 registry/store 修复路径与“不证明 import”的准确语义，别把版本匹配改叫激活成功。
2. 对 file/link/git/归档等来源明确显示为何 store 修复不可用，并提供“选完整本地包修复”动作；复用 R2 的检查/安装，不另造安装器。修复后保留原数据与选择状态，挂待重启提示。
3. 失败可展开结构化诊断/包操作日志，说明清单恢复与模块文件未确认；启动加载验证失败时能回到同一修复入口。
4. 用本地同名包在改过文件后失败、取消、缺离线源、来源不支持及下一次启动加载失败的 fixture 覆盖；不强制无限保留上个版本副本，但不能承诺没有验证过的回滚。

### R4：公司发现→选择→有效保存（C15，关联 C16/C18）

入口：[extension.ts](../../apps/vscode/src/extension.ts) 的 configureCompanyEndpoint/writeCompanySettings、[chat-view.ts](../../apps/vscode/src/view/chat-view.ts) 的 answerSetProviderModel、[settings.ts](../../apps/vscode/src/host/settings.ts)、[ModelListEditor.tsx](../../packages/client/ui-settings-models/src/client/ModelListEditor.tsx)。

1. 读取 VS Code inspect 配置的 user/workspace/folder 层，选择明确拥有的写入目标；写后重读有效 URL、mode、route、model。已有 workspace 覆盖时提示用户并写入正确层，或明确拒绝而保留草稿，不能回 ok:true 但运行时仍读旧值。
2. 保留 API 发现列表和用户显式选择，不要求手输 ID，也不自动选第一项。用 mock 公司网关连起配置→发现→候选→选择→有效值→overlay→重启，同一测试覆盖 workspace override 和保存失败。
3. UNCONFIGURED_MODEL_ID 不仅写注释：配置完整前阻止正式推理提交，给“先获取并选择模型”的动作；不可把占位发给真实网关造成无意义 404。setup/发现仍可用。
4. 可选 key 不应被 setupStatus 一律算不完整；将“SecretStorage 未存 key”和“端点要求鉴权但缺凭据”分开，无法确认后者就显示未检查。URL 切换不沿用旧模型成功提示，重新发现并确认对应目标。
5. 公司 capacity 保持部署声明，发现不返回容量时不猜；保存 key 失败、配置部分保存、重启失败各自准确报告。随后执行 R8。

### R5：transport 关闭后不得登记新等待（C21，关联 C25）

入口：[WebviewTransport](../../apps/vscode/src/webview/main.ts) 的 fetch/binaryFetch/upload/openStream/loadBundle/requestAsset/send/dispose，以及 [CompanionBridge.dispose](../../apps/vscode/src/host/companion-bridge.ts)。

1. 在所有公开入口和任何 await 后检查 transport closed/generation；closed 时立即抛结构化 reset 错误，不能先把 Promise 放 Map，再由 send 静默丢弃消息。send 失败也必须结算对应等待。
2. 把刻意 stop 与异常 exit 的等待结算规则写清并实现。可以使用不显示崩溃提示的 reset/closed 应答；不要为了丢旧代次迟到帧而漏掉当前等待的结束。页面 replacement/pagehide 不能作为唯一未经测试的假设。
3. abort/reset 时移除 fetch/upload listener、取消正文 reader/上行 producer、释放 ack 等待并防止后续发送；避免悬挂和成功假象。
4. 增加 dispose→fetch/upload/asset/stream 的调用测试、读取期间 dispose、同页重启、迟到回复、非受控 post 失败。必须等待 Promise 确实 resolve/reject，并检查 pending 集合清空，不只断言零 postMessage。

### R6：资源准备必须全量成功或可见失败（C22）

入口：[bridge.ts](../../apps/vscode/src/host/bridge.ts) 的 prepare/materializePackageAssets、[模块注册表](../../packages/client/modules/src/index.ts) 的 packageAssetReferences、[webview/main.ts](../../apps/vscode/src/webview/main.ts) 的 resolveAsset/loadBundle。

1. 取消“只准备前 256 项然后成功”规则。超限要明确失败，或实现可证明依赖完整的按需声明清单；不能让后续代码同步解析到没有服务的原地址。
2. 区分已不属于清单的可忽略文件与已声明必要资源读取失败；必要项非 2xx/超大/不可访问时不发布半包成功。启动失败至少隔离依赖插件并显示可操作错误；不能只 log 后执行其工厂/样式。
3. require.asset 对声明但未准备引用要有明确失败，不返回不可用 literal 假成功。保留 ready 和 lazy chunk 的“先合并映射再执行”顺序。
4. 将数量、单项字节、启动总字节等部署可调上限放到已验证的配置，并在枚举/读取前就限制工作量；枚举目录权限错误不能一概当作“没有资源”。保留 exports/path/MIME/SVG 校验，勿放宽 CSP。
5. 补 257 项、后续项读取失败、初始包超限、分片新增资源、新 revision、取消和关闭测试；最小图片 import+CSS 背景+split chunk 用真实 registry→carrier fixture 验证，不只 fake map。
6. 目录 HTTP(S) 图标物化仍未做：若要交付，使用有目标限制/大小/MIME/超时/取消的 Host 读取，再映射 Webview URI；默认不开放任意网络。若本轮不支持，明确目录格式只允许现有受限内联图片，并显示可识别占位。

### R7：正文读取期间取消（C25）

入口：[readTextBody/requestFetch](../../apps/vscode/src/webview/main.ts)。

1. 在读正文之前安装 signal/reset 监听，用受控 reader 读文本并在 abort/dispose 时取消；若采用 race，必须连实际 reader 取消与 listener 清理一起处理，单独 Promise.race 只让调用结束仍可能继续读。
2. 添加合理且可配置的 unary 文本体大小上限；大流/二进制仍走现有 upload carrier，不能无界 request.text()。不改变 Request/init 的标准覆盖与已有初始 abort 零发帧保证。
3. 测试长时间不结束的 text/plain body 中 abort/reset、UTF-8 多块边界、超限、已消费 Request、取消与发首帧竞态；取消后不发 fetch，也不遗留 reader 或监听。

### R8：统一源码版本重新构建和打包

1. 先冻结本批要交付的源码快照，记录真实可用版本信息和相关文件 digest；没有 .git 时如使用仓库已有的合成构建变量，记录是合成值，不能伪造提交或把旧构建输出冒充本次。
2. 在 R1–R7 修改后执行 build:artifacts，再 build:check；重建扩展和 Web 客户端，使公司 setup/选择写回所需 Host 与 Client 一起更新。
3. 用当前输入重做 runtime:standalone 与候选 VSIX，保留 Office payload 与 pnpm 验证。解包到仓库外临时目录，对完整引用链和 source map/构建清单比较，不只比较几个入口与旧 lib 的哈希。
4. 验包内有 configureCompany、set-provider-model、未配置模型流程与 C21/C22/C25；mock 网关、隔离 home、受限 PATH 从候选实际启动，执行配置/发现/选用、附件、流与资源往返。
5. 记录 SHA-256、命令、退出码、使用的候选路径、未运行项目；重新验收通过前不标最终可交付。更新本次记录和两份实现报告的过期表格，避免同一报告一面说 runtime 完成、一面说未准备成功。

### R9：尚未做的 C9/C10（继续暂缓，以下为以后实施方法）

入口：[host.ts](../../apps/vscode/src/host/host.ts)、[boot.ts](../../apps/vscode/src/host/boot.ts) 的 home/profile 所有权、workspace 注册表与 plugin-manager 持久状态消费者。

1. 先确定数据归属。优先设计规范化 workspace 身份对应稳定 home/profile；同一 workspace 的多窗口仍需锁/单 owner，不能只哈希路径就认定消除并发。明确大小写、UNC、符号链接和 workspace 移动处理。
2. 为旧共享 home 提供迁移/只读历史入口和备份恢复；不能静默丢会话或让多窗口各自复制后覆盖。若必须跨 workspace 共享历史，则用共享 owner 服务而非各进程缓存回写。
3. 选定方案后，注册表写入在跨进程锁内重读→修改→原子发布，加入版本/通知；避免本进程启动时旧 state 覆盖别人新值。补崩溃与锁持有者恢复。
4. C10 按相同 profile/模块存储归属协调安装、替换、启用/禁用、修复和清理；破坏性维护先查其他 owner 使用/忙碌，拒绝不安全操作，并通知其他窗口需重启，不自动杀其他窗口。
5. 用两个隔离进程交错写入同一 workspace，以及两个不同 workspace、owner 崩溃、竞争替换和旧 manifest 清理测试；单进程队列不等于跨窗口通过。

### R10：非核心残留与失败检查收尾

1. C12/C22 的桥与服务上限使用统一已验证配置；错误图片提供 locale-owned 占位和有限重试，不把 alt 当成功渲染证据。
2. 如果启用可选 market，明确定义 repository/CDN/图标的内网目标限制与显式禁用，不以默认未挂载证明未来仍无外联。
3. 对本轮 manager 两个超时拆解 Git/pnpm 阶段与清理日志，确定测试环境或实际流程原因；保留失败证据，在明确原因后修 fixture/实现并只复跑相关用例，不单纯加 timeout 或全局跳过。
4. 新增 client-modules 方法的服务目录生成仍有开发方报告的类型链接阻塞：定位 WorkspaceFileDiffOptions 链接，修 owning 文档/JSDoc/注册后重跑生成与校验，不能编辑生成页假装成功。本轮未独立重跑该生成器，不将其历史失败升格为本轮复现。
5. 真实公司网关可用后验证 /models、无 key/401/403/超时、工具调用与取消；SecretStorage 测试只记录来源状态不输出密钥。真实 GUI、安装和双窗口手工验证作为后续部署证据列出，不作为本轮代码评估的替代或唯一条件。

## 下一轮回交要求

优先完成 R5/R7、R2、R1/R4/R6，再做 R3 与 R8 集成；共享 webview/bridge/manager 文件指定唯一代码负责人，避免两人覆盖。C9/C10 维持暂缓，未做部分不能悄悄计入通过。

每个 R 项回交：原触发场景与失败用例、修改文件及行为、命令/退出码、对原缺陷的反例测试、当前候选包证据、仍未验证项目。验收只据本次实际证据更新，不叠加两批不同快照的测试数字作零缺陷保证。
