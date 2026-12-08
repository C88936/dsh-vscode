# C1–C20 代码验收

验收日期：2026-11-17（Asia/Shanghai）。本记录对照 [实现报告](C1_C20_IMPLEMENTATION_REPORT.md) 与 [原始问题](INTRANET_PLUGIN_ECOSYSTEM_REVIEW.md)，评估当前源码、调用链和聚焦测试。真实点击不作为本轮通过条件；不修改产品代码、不处理任务一、不恢复小时级排查。

## 结论

本批不能整体验收通过。“14 项代码已完成”不能直接作为验收统计：C4 有可复现解析缺陷，C6/C14 没有完成原要求中的离线依赖与操作层保护，C16 仍有错误凭据提示。按本轮代码标准，9 项限定范围通过、7 项部分通过、2 项不通过、2 项依报告所述既有决定暂缓。暂缓不计作完成，也不擅自恢复开发；本轮没有重新核验历史决定的原始对话。

## 逐项判定

| 项目 | 判定 | 依据与剩余条件 |
| --- | --- | --- |
| C1 | 部分通过 | boot 已注入随包 pnpm，准备与打包检查已有；尚无新产物证据，且 host.start 的早期 Node 检查未传选定 Node，干净机器启动链仍有关联阻塞（C23）。 |
| C2 | 通过 | VS Code overlay 关闭 registryProbeEnabled；原有服务保留。此判定仅关闭公共 registry 探测，不承诺所有插件网络请求关闭。 |
| C3 | 通过 | 本地模块挂载拒绝归档并指向 bundle 安装；保留目录与模块入口。 |
| C4 | 不通过 | targetEntry 遇到首个活动条件直接返回；嵌套无匹配时未继续外层 default。当前源码提取探针返回 undefined，预期为 ./default.js。 |
| C5 | 部分通过 | 重启横幅与命令接通；extension 的 restart 捕获后不抛错，调用方可误认成功；noteRestart 用开关状态覆盖文件替换状态，重新启用可清掉待重启项；缺 busy 协调。 |
| C6 | 部分通过 | 原生选文件/目录已接到安装流；尚无依赖完整性校验，不能验收为完整离线 bundle 导入。 |
| C7 | 通过 | dropRetiredBundles 只清显式 retired，不再按包暂时不可解析移除选择；共享清单协调保留在暂缓的 C10，不据此否认本项窄修复。 |
| C8 | 通过 | 每窗口 launch UUID 目录与限定删除范围已实现；不等于持久存储已经隔离。 |
| C9 | 暂缓 | 实现报告记载此前决定本轮不做；本轮未实施，不计通过。 |
| C10 | 暂缓 | 依赖共享数据归属；实现报告记载此前决定本轮不做，不计通过。 |
| C11 | 部分通过 | 更新失败已限定恢复清单/锁文件；tools.ts 的 cancelled 仍声称 nothing changed，且缺可达的离线 repair。验收不强制增加通用模块树事务回滚，但必须准确报告恢复范围并给出可用修复路径。 |
| C12 | 通过（详情图片范围） | binary 帧、限定详情路由、Blob URL 与释放已连通；固定 5 MiB 上限需记录为限制。此结论不覆盖 C22 的安装包资源或其他传输帧。 |
| C13 | 通过（当前组合） | VS Code 为 plugin-manager 设置空 CDN 源，未安装详情返回 unavailable；可选 market 的 repository 回退尚未封闭，启用它需另审。 |
| C14 | 部分通过 | 本地身份/版本/依赖展示与 no-HMR 替换已有；installBundle 只按预先已知身份保护管理包，没有等效安装自带包拒绝，新归档还可能事前身份未知；依赖闭包未验证。 |
| C15 | 通过（配置入口） | openai-compatible 为默认，公司 overlay 固定默认模型，缺配置有告警；不代表已实现自动发现并写回公司模型的 setup，也不代表 API 已认证。 |
| C16 | 部分通过 | 清公司 key、provider 定向诊断、URL userinfo 拒绝与保存/运行差异提示已有；clearLlmKey 成功文案无条件断言托管凭据仍有效，代码并未检查该来源，须改为条件性提示。 |
| C17 | 通过（参数声明） | 可选 contextWindow/maxTokens 写入并校验正整数；省略时是适配器默认，不是公司模型实测容量。 |
| C18 | 通过 | 发现目标签名与请求序号、卸载失效处理存在；过期结果不应回填当前草稿。公司部署路由被 C19 锁定导致发现不可用的问题仍由 C19 承担。 |
| C19 | 不通过 | overlay 的全局 deploymentOwnedProvider 与 ProviderEditor 的 declared=true 判定会锁住用户自建 pi-ai 路由，并显示 inheritedModels；必须以实际部署 route 身份判断。 |
| C20 | 部分通过 | 拒绝非 file scheme；只取第一根，运行中工作区变更没有重新绑定或提示重启，不能认定工作区生命周期完成。 |

## 必须退回的修复

1. C19：将部署归属限定到实际 route，补用户自建 provider 可编辑、用户模型可见、可发现/添加模型的回归用例。
2. C4：修正嵌套条件无匹配时继续查找其他活动条件的语义，保留显式拒绝与缺文件错误；优先复用维护中的 resolver。
3. C5：向调用方报告重启失败，分别记录文件替换与开关差异；补替换→禁用→启用仍需重启用例，并协调运行任务。
4. C6/C14：明确 prepared bundle 格式与离线闭包校验，把安装自带包及管理包保护放到 authoritative install operation，不能仅依赖界面检查。
5. C11/C16：取消/恢复与凭据来源文案只陈述已确认事实；修复指引须可从 VS Code 使用，不依赖未交付 CLI。
6. C20：工作区变更给出受控重绑或重启提示，明确多根策略。

C23 属于 C1 关联启动阻塞，仅作依赖提示；C25、C21/C22 不加入本轮修复范围。C9/C10 不因后续顺序建议自动恢复。

## 本轮验证与证据边界

本轮实际运行扩展 Vitest：22 文件、149 测试通过，退出码 0；扩展 TypeScript 检查退出码 0。首次从仓库根传扩展配置未发现测试、退出码 1，随后在 apps/vscode 正确目录运行成功；不把首次失败记为产品缺陷。Shell 服务因 sandbox provisioning 拒绝访问无法启动，使用 Node 子进程运行上述检查，没有请求提升权限。

C4 探针提取当前 plugins.ts 的 targetEntry/stringEntry，经 TypeScript 转译后执行：输入 { import: { browser: './browser.js' }, default: './default.js' }，实际 null（代表 undefined），预期 ./default.js；退出码 0 表示探针运行完毕，不表示被测行为通过。日志位于 .tmp/c1-c20-acceptance-tests.log、.tmp/c1-c20-acceptance-typecheck.log、.tmp/c1-c20-acceptance-exports.json。

其余原报告测试数字是开发人员/既有记录提供的证据，本轮未全量重跑；源码核对不能替代未执行测试。未运行总构建、build:check、runtime:standalone、安装、真实公司 API、GUI 或全仓检查。无产品代码修改，因此不声明实现完成或新安装包可交付。

## 开发交接：目标、顺序与修改步骤

本节是待执行的开发说明，不是新增完成声明。接手者不需要知道此前对话；先按本节理解产品，再依据上面的逐项判定修改。若源码已经变化，先重读对应文件与测试，以当前源码确定缺口，避免覆盖其他人的工作。

### 交付目标与范围

最终使用者是纯内网公司的 VS Code 用户。交付物是可以离线安装的 DSH VSIX；同事不应为了启动、使用公司 API 或安装公司插件先配置开发仓库、系统 Node、系统 pnpm 或 DSH CLI。运行时由扩展携带并管理；Office 既有 payload 必须保留，不能为绕过构建失败删掉校验。

模型入口使用公司的 OpenAI-compatible URL 和可选 API key，不要求 DeepSeek 登录或公网 DeepSeek API。用户输入地址和凭据后，应通过 API 获取模型列表并选择，所选模型保存到真正控制启动的配置中；不把“要求用户手输模型 ID”当最终流程。自动发现失败时保留草稿并显示可重试错误；手动填 ID 只能作为明确的兼容入口。发现返回 ID 不代表已经知道上下文容量、输出上限或所有协议能力。

插件入口是 DSH 内的 Plugins 页，和 VS Code 的“安装扩展 VSIX”不同。追加或替换公司 bundle，应能从本地准备好的目录/归档进入 inspect → 检查 → 确认 → install → 待重启 → 生效流程；原始模块挂载 dsh.localPlugins 不是完整 bundle 安装的替代品。整个流程需能说明失败原因与下一步，不能让用户去执行未交付的 dsh/pnpm 命令。

本轮已通过项作为回归约束，不重写通用 agent loop、不恢复登录/语音/右侧预览。C9/C10 暂缓，不能借修复新增 home 迁移或跨窗口协议；C21/C22/C25 也不自动加入。C23 影响独立启动，作为 C1 依赖单独列出，若分配给另一位开发者，C1 必须保留等待关联修复状态。任何整体“VS Code 顺利使用”结论仍需列出这些已知限制，不能仅凭 1–20 通过抹去范围外问题。

### 开始前与执行顺序

1. 阅读 [交接记录](READINESS_HANDOFF.md)、[架构](../architecture.md)、[防御规则](../defensive-patterns/README.md)、目标目录 AGENTS.md、[测试规则](../testing.md)。修改 packages/ 前完成仓库要求的阅读。
2. 记录接手时相关源码和已有修改，保留其他开发者未提交的工作；使用临时 home/profile 和临时 bundle 测试，不重置真实用户配置与历史会话。
3. 按下表分批实现。每批先补能暴露问题的行为用例，再修改实现，最后跑对应测试和类型检查。不同批次共享文件时按顺序合入，不同时覆盖。
4. 修改 public 配置或 Remote 数据时更新全部消费者、schema、文档和必要生成物；新增 UI 文案放 locale 字典；涉及持久化类型按仓库规则确认兼容性。不得仅替换一个字段名而漏掉传输与组合层。

| 顺序 | 开发包 | 交付结果 |
| --- | --- | --- |
| 1 | C19/C24 | 仅公司部署 route 受保护，自建 provider 恢复可编辑 |
| 2 | C4 | 合法 ESM 根导出按条件正确解析 |
| 3 | C5 | 待生效状态准确，重启有真实成功/失败结果 |
| 4 | C6/C14 | 本地完整 bundle 可检查、可安装、可控替换 |
| 5 | C11/C16 | 失败恢复可操作，状态与凭据提示准确 |
| 6 | C20 | 工作区变化不会让界面与 companion 使用不同目录 |
| 7 | C1 与关联 C23、公司首次配置衔接 | 包内工具可启动，发现的模型可保存并用于下一次启动 |
| 8 | 构建与代码验收收尾 | 当前源码、构建和 VSIX 内容证据一致 |

### 1. C19/C24：用 route 身份限定部署归属

修改入口：[模型设置 Host](../../packages/client/ui-settings-models/src/index.ts)、[ModelsSection.tsx](../../packages/client/ui-settings-models/src/client/ModelsSection.tsx)、[ProviderEditor.tsx](../../packages/client/ui-settings-models/src/client/ProviderEditor.tsx)、[ModelListEditor.tsx](../../packages/client/ui-settings-models/src/client/ModelListEditor.tsx)、[VS Code overlay](../../apps/vscode/profile/vscode.patch.yml)、[provider.ts](../../apps/vscode/src/host/provider.ts)。通过检索 deploymentOwnedProvider/deploymentOwned 找齐 store、Host 描述、Remote/Client 传递和配置生成物；本列表是入口，不代表全部消费者。

1. 将全局 boolean 改成明确的部署 route 身份（例如可选 deploymentOwnedRoute 字段；命名由实际 schema 决定），并从 VS Code 实际 dsh.providerRoute 生成，不能硬编码 company。
2. 静态 overlay 移除全局锁定开关；由动态 provider overlay 或同一部署配置拥有者，把实际 route 传给 ui-settings-models。在 deepseek 模式或无部署 route 时不产生额外锁定。
3. Host 描述和 Client store 保留 route 身份。ProviderEditor 仅当 namespace 是 pi-ai 且当前 provider ID 等于部署 route 时设置只读；declared=true 仍表示手动声明，不参与所有权推断。
4. 部署 route 显示部署层值并指向实际 VS Code 设置；其他用户 route 显示自己的 draft/user models，恢复 URL 编辑、模型添加和发现。不能在此过程中删除用户 overrides 或清空 key。
5. 保持配置写入层对部署字段的拒绝；不能只移除 readOnly 让保存永远失败。公司 route 的“发现模型→选用→写回”由第 7 节接通真实 owner。

测试入口：[components.client.spec.tsx](../../packages/client/ui-settings-models/tests/components.client.spec.tsx)、[provider-form.client.spec.tsx](../../packages/client/ui-settings-models/tests/provider-form.client.spec.tsx)、[provider.spec.ts](../../apps/vscode/tests/provider.spec.ts)。必须覆盖部署 route、自建 route、非默认部署 route 名、deepseek 模式、用户原有模型仍显示、发现/添加可用及部署字段写入拒绝。完成标准：锁定的是指定路由，用户新增路由不再被误锁。

### 2. C4：修正 ESM 条件解析

修改入口：[plugins.ts](../../apps/vscode/src/host/plugins.ts) 的 packageEntry/exportEntry/targetEntry 与 [plugins.spec.ts](../../apps/vscode/tests/plugins.spec.ts)。

1. 先在 plugins.spec.ts 增加失败用例：exports 为 import:{browser:'./browser.js'} 加外层 default:'./default.js'，包中存在 default.js；pluginEntry 必须返回 default.js 对应 file URL。
2. 检查仓库已有 resolver 的可用性，优先使用维护中的解析器并明确 import/node/default 条件。若保留有界实现，必须区分“条件未匹配”“显式 null 拒绝”“非法 target”，不能把所有情况当成 undefined 然后统一尝试下一项。
3. 条件对象按声明顺序判断；活动分支仅在内部无匹配时继续外层候选；显式拒绝和非法导出遵循所采用的 Node 语义。数组回退也按 resolver 规则，不能按“文件不存在就试下一文件”自行扩展。
4. 保留 exports 优先、无 exports 时的兼容入口，以及最终入口存在且为文件的检查；显式不兼容 exports 不能偷偷回退 index.js。

用真实临时包覆盖字符串根、点根映射、嵌套无匹配回退、条件顺序、null、require-only、数组、缺目标。可增加隔离 Node import 对照；禁止把提取函数探针代替正式回归用例。完成标准：上述已复现用例修复，既有合法插件仍可加载。

### 3. C5：重启结果与待生效状态分别处理

修改入口：[extension.ts](../../apps/vscode/src/extension.ts) 的 restart、[chat-view.ts](../../apps/vscode/src/view/chat-view.ts) 的请求回复、[webview/main.ts](../../apps/vscode/src/webview/main.ts) 的重启 Promise、[manager-store.ts](../../packages/client/ui-plugin-manager/src/client/manager-store.ts) 的 noteRestart/restartHost。

1. restart 记录并展示错误后，向调用方重新抛出或返回明确失败结果；若改返回类型，完整更新命令、Webview 回复和页面接收，不把 fulfilled Promise 自动解释为重启成功。
2. 每个 bundle 独立保存“运行时启用状态”“已保存启用状态”“待应用的文件安装/替换/移除”。启用状态回到原值，只清除开关差异；不能抹掉待应用的文件变化。
3. 页面重建不能无条件清空待生效横幅。优先从 Host 的已保存/运行状态重建；若需要持久记录，由 Host 按 profile 和 bundle 记录，与成功启动的运行代次关联，不能只依赖浏览器内存。读取旧状态时按仓库持久化规则处理。
4. 仅当新 Host 启动且页面连接恢复，并确认对应保存状态已加载后清除记录；失败保留记录并提供日志与重试。用户点击重启后不要提前显示“已生效”。
5. 重启前使用现有服务检查运行 turn、包操作和受影响终端。不能协调安全停止的操作先拒绝并解释；需要中断时明确确认、等待停止，再重启。不凭前端 busy 标记判断所有 Host 工作都已结束。

测试入口：[manager-store.client.spec.ts](../../packages/client/ui-plugin-manager/tests/manager-store.client.spec.ts)、[components.client.spec.tsx](../../packages/client/ui-plugin-manager/tests/components.client.spec.tsx)、[host-lifecycle.spec.ts](../../apps/vscode/tests/host-lifecycle.spec.ts)、[chat-view.spec.ts](../../apps/vscode/tests/chat-view.spec.ts)。覆盖替换→禁用→启用仍待重启、纯开关往返可清除、初始禁用 bundle 替换、页面重建、启动失败、视图刷新失败、成功后清除和 busy 拒绝。完成标准：页面提示与运行状态一致，失败从命令一直传到调用页面。

### 4. C6/C14：本地包先验证，再改 profile

修改入口：[local-path-picker.ts](../../apps/vscode/src/host/local-path-picker.ts)、[local-bundle.ts](../../packages/boot/plugin-manager/src/local-bundle.ts)、[plugin-manager index.ts](../../packages/boot/plugin-manager/src/index.ts) 的 inspect/installBundle、[operations.ts](../../packages/boot/plugin-manager/src/operations.ts)、[manager-store.ts](../../packages/client/ui-plugin-manager/src/client/manager-store.ts)。

1. 明确 v1 支持的 prepared bundle 格式、相对路径基准和准备方式，写入包 README 与 [部署说明](DEPLOY.md)。区分“可读 package.json 的普通 tgz”和“依赖齐全、可在隔离环境安装的离线包”；不要因为归档列出了 dependencies 就标为完整。
2. prepared 包必须携带可验证的身份、版本与所需依赖闭包。推荐复用 pnpm 离线 store/锁定记录及部署准备机制，定义匹配随包 pnpm 的导出/导入方式；不要发明第二套包解析和安装器。列明 peer/optional/native 依赖和构建脚本的支持范围；无法支持的组合必须明确拒绝，不能静默缺依赖。
3. inspect 只读解析身份、兼容性、原版本→新版本、声明依赖与缺失项。普通目录/归档若不能证明离线完整，明确标为未满足离线要求，不进入“保证离线成功”的路径。
4. 在 installBundle 的操作层、运行 pnpm 或构建脚本之前再次执行身份与所有权检查：拒绝替换安装自带包和管理自身所需包。未知身份先解析 prepared 包，不能用 known===undefined 跳过。若其他 spec 无法提前确认安全，不允许走本地替换入口。
5. UI 展示检查结果并显式确认替换；Host 重新检查包身份/内容一致性，防止 inspect 后同一路径换包。继续使用现有审批机制，不自动许可 install scripts，不将用户确认替代脚本审批。
6. 安装使用 C1 的随包 invocation 和明确离线配置；缺依赖在修改有效 profile 前报告，不自动尝试公网 CDN/registry/Git。暂存检查和现有 profile 锁内的发布顺序要一致；中途失败沿用准确的恢复结果。
7. 保留用户启用/禁用选择、插件数据与凭据。成功替换在 no-HMR 下报告待重启，接入 C5；不能在重启前宣称运行中 provider 已替换。

测试入口：[local-bundle.spec.ts](../../packages/boot/plugin-manager/tests/local-bundle.spec.ts)、[manager.spec.ts](../../packages/boot/plugin-manager/tests/manager.spec.ts)、[operations.spec.ts](../../packages/boot/plugin-manager/tests/operations.spec.ts)、[manager-store.client.spec.ts](../../packages/client/ui-plugin-manager/tests/manager-store.client.spec.ts)。临时 fixture 至少包含：带传递依赖的 bundle、缺依赖、兼容/不兼容版本、身份未知归档、伪装管理包、安装自带包直接调用拒绝、同路径换内容、同名不同版本、禁用包替换。网络调用桩设为失败，验证完整包仍可安装；拒绝用例断言 pnpm/脚本未执行、有效 profile 未改变。完成标准：从本地完整包可离线安装及替换，直接调用后端也不能绕过保护。

### 5. C11/C16：恢复与凭据只能报告事实

修改入口：[tools.ts](../../packages/boot/plugin-manager/src/tools.ts)、[plugin-manager index.ts](../../packages/boot/plugin-manager/src/index.ts)、[operations.ts](../../packages/boot/plugin-manager/src/operations.ts)、[extension.ts](../../apps/vscode/src/extension.ts)、[env.ts](../../apps/vscode/src/host/env.ts)、[diagnostics.ts](../../apps/vscode/src/host/diagnostics.ts) 与插件页 locale。

1. C11 将 cancelled 的 nothing changed 改为基于结构化结果的描述，分别报告是否恢复 manifest/lockfile、模块文件是否确认可用、脚本审批是否已保存、操作结果是否未知。审批先于恢复快照写入时不能称为全部恢复。
2. 为失败包提供 Plugins 页可达的“从本地包修复/重新安装”动作，复用 C6/C14 的检查与 C1 的 invocation；验证成功后才允许报告已修复，失败保留诊断和下一步。不能声称已拥有上个版本的闭包，除非实际保留且验证过。
3. tools.ts 的 stop-profile/pnpm-missing 等提示按 carrier 能力给出指导：VS Code 指向插件页、受控重启及随包工具诊断；保留其他实际携带 CLI 的 carrier 所需通用提示。不要全局把 CLI 文案替换成 VS Code 文案。
4. C16 删除清 key 后“托管凭据仍有效”的无条件断言。提示只说 SecretStorage 中这一项已删除，其他来源可能仍有效且未被删除；若 Host 没检查来源，明确未检查。不显示凭据值，不声称 API 已可用。
5. 检查 set/clear key 是否会通过 restart 立即中断任务；统一使用 C5 的受控重启。失败提示区分“密钥已保存/删除”和“新配置尚未启动”，不因启动失败误报 SecretStorage 写入失败。

测试入口：[tools.spec.ts](../../packages/boot/plugin-manager/tests/tools.spec.ts)、[manager.spec.ts](../../packages/boot/plugin-manager/tests/manager.spec.ts)、[env.spec.ts](../../apps/vscode/tests/env.spec.ts)、[diagnostics.spec.ts](../../apps/vscode/tests/diagnostics.spec.ts)、[settings.spec.ts](../../apps/vscode/tests/settings.spec.ts)。覆盖改过文件后的失败/取消、审批已保存、离线修复成功/缺源失败、凭据仅存于 SecretStorage/其他来源/无来源、删除成功但重启失败。涉及模型可见提示时按仓库规则更新所属 recorded-session snapshot。完成标准：用户知道哪一步成功、哪一步尚未恢复，并可在 VS Code 内继续处理。

### 6. C20：保存本次启动实际绑定的工作区

修改入口：[host.ts](../../apps/vscode/src/host/host.ts) 的 cwd/workspacePath/start/restart、[extension.ts](../../apps/vscode/src/extension.ts)、[workspace.spec.ts](../../apps/vscode/tests/workspace.spec.ts)。

1. 启动时解析并保存本次 companion 的实际绑定目录，不让 getter 每次读最新 workspaceFolders、但 companion 仍留在旧目录。命令、诊断、打开文件与 agent 工作区都引用同一个启动绑定。
2. 订阅 onDidChangeWorkspaceFolders，比较实际绑定与变更后的目标。无实质变化不提示；变化时显式显示待重新绑定，不自动中断任务。
3. 复用 C5 的 busy/停止/重启机制完成切换；切换成功后更新绑定、DSH Workspace 与页面。启动失败必须保持明确失败状态，不把新目录显示为已运行。若旧根已被移除，禁止继续接受依赖旧绑定的新任务并提供恢复路径。
4. 本轮最小多根策略可以仍是“仅使用第一根”，但必须在 UI/部署说明明确指出当前根及限制；重排第一根也按目录切换处理。非 file scheme 继续拒绝，不宣称支持 WSL/SSH/容器。

测试覆盖增加根但首根不变、首根删除/重排、全部关闭、非 file scheme、运行任务中变更、重启失败与成功后绑定一致、事件 disposer 清理。完成标准：界面、命令和 companion 使用同一目录，变化可见且受控。

### 7. C1 收尾及公司 API 首次配置衔接

C1 修改入口：[boot.ts](../../apps/vscode/src/host/boot.ts)、[host.ts](../../apps/vscode/src/host/host.ts)、[companion-bridge.ts](../../apps/vscode/src/host/companion-bridge.ts)、[准备脚本](../../apps/vscode/scripts/prepare-standalone-runtime.mjs)、[打包脚本](../../apps/vscode/scripts/package-vsix.mjs)。

1. 关联 C23：host.start 的早期预检必须与 CompanionBridge.start 使用同一选定 Node。最小修法是把 this.nodePath 传给 resolveNodeExecutable；若重复解析存在时序差异，统一在本次启动解析并传递结果，不改变既有显式设置/环境/随包 Node 的优先级。
2. pnpm 执行、生命周期脚本和诊断必须使用本次选定运行环境，不能在隔离 fixture 无系统 Node/pnpm 时意外使用开发机 PATH。缺 payload 明确失败，不退回在线下载。
3. 查清 runtime:standalone 的 Office primary-runtime/runtime.json 记录为何没进入 deploy 闭包，修正准备/复制输入，保留 Office 功能与版本检查。该问题是本次打包输入缺失，不据此重开任务一验收。
4. 在仓库外临时目录解压候选 VSIX，检查随包 Node、pnpm 入口、版本记录与 Office payload 齐全。用空/受限 PATH 运行包内工具及隔离 companion 启动测试；故意缺 pnpm/Office 记录必须阻止出包。不能用现有旧 VSIX 给新源码记通过。

公司首次配置入口关联 C15/C18/C19；这是总体使用要求的补足，不能将 C15 的“配置入口通过”当成自动模型流程已经完成。优先修改现有 [settings.ts](../../apps/vscode/src/host/settings.ts)、[extension.ts](../../apps/vscode/src/extension.ts)、[ModelsSection.tsx](../../packages/client/ui-settings-models/src/client/ModelsSection.tsx)、[ModelListEditor.tsx](../../packages/client/ui-settings-models/src/client/ModelListEditor.tsx) 和 [模型 operations](../../packages/client/ui-settings-models/src/client/operations.ts)。

1. 提供可从未配置状态打开的 setup/配置入口：先收集公司 URL 与可选 key，再调用既有模型发现服务；不能要求先填 model 才能启动发现。缺 model 时如果当前 providerPatch 拒绝启动，需采用启动前 host 发现或不依赖配置完整的现有入口，不能卡在“先启动才能配置、先配置才能启动”。
2. 优先复用现有 provider 发现 API 和验证，不另造一套公网请求。若须新增 Host 调用，将其封装为受控服务；外部 wire 输入需验证，key 不经日志或普通设置持久化。
3. 展示发现候选并由用户选择。使用 C18 的目标一致性与取消规则，URL/key 改变后旧响应不能覆盖当前选择；不要静默采用列表第一项。
4. 把选择写入实际部署 owner：VS Code dsh.llmModel（与 dsh.llmBaseUrl/providerRoute 同一部署配置目标），key 进 SecretStorage。不能只在 profile 写模型，因为启动 overlay 会覆盖它；工作区/用户设置落点须与读取优先级一致，不能无意修改仓库共享配置。
5. 保存失败保留草稿并准确指出失败项；保存成功后走 C5 受控重启。重新打开设置能看到已保存模型，provider patch 和 agent-default-model 使用同一 route/model。
6. 对 401/403、发现不支持、空模型列表、超时、断连展示可重试结果并保留输入，不回退公网 DeepSeek。无鉴权端点允许不填 key；“没有 SecretStorage key”不能一概判为配置失败。

测试通过 mock 公司网关响应验证“未填模型→发现→选择→保存→生成 patch→重启绑定”完整调用链，并覆盖目标切换、保存失败、无 key 网关及发现失败。真实公司 API 不可用时明确记录仅有 mock/代码证据；不因此把手输模型作为默认交付流程。

### 8. 开发者回交与复验清单

下列是接手者待执行的检查要求，本次文档补充没有执行这些新增行为或构建。扩展测试从 apps/vscode 目录运行 package.json 的 test/typecheck；Host/Client 用根 Vitest 配置按上述实际测试文件过滤。避免从仓库根直接套用扩展配置导致找不到 tests。

1. 每批运行修改包的定向测试与类型检查；失败用例必须先能复现原问题，不能通过删用例、提高超时或忽略异常取得通过。
2. 对新增服务、状态和模型可见输出按仓库规则补 unit/e2e/snapshot；未运行、跳过和因缺 API key 自跳过必须分别列出。检查 client 文案国际化与配置生成物消费者。
3. 代码完成后运行 build:artifacts，再运行 build:check（或总 build）。准备独立 runtime 并打包候选 VSIX，记录完整命令、退出码、产物路径及 SHA-256。
4. 按第 7 节验证实际候选内容与隔离启动；公司模型、安装/替换、重启失败、修复与工作区变化用代码调用链和隔离 fixture 验收，真实 GUI 点击不作为本轮强制条件。产物/构建未验证则单独留状态，不以源码测试代替。
5. 更新 [实现报告](C1_C20_IMPLEMENTATION_REPORT.md)、本验收记录与 [交接记录](READINESS_HANDOFF.md)，同时修正受影响 README/DEPLOY：例如 overlay 归属、真实 storage 路径、本地 prepared bundle 与动态 launch 目录说明，不保留与当前代码相反的操作指导。
6. 回交逐项说明：原触发场景、实际修改文件与行为、测试及退出码、产物证据、剩余限制、下一位可直接执行的动作。暂缓项仍标暂缓；没有实际验证的结果不能写“通过”。

完成判定应按用户路径给出：同事拿到 VSIX 后能在本地工作区启动 DSH，通过公司 URL/key 获取并保存模型，使用本地完整 bundle 安装或替换，看到准确待重启状态，失败后在 VS Code 内恢复。任何路径被已知问题阻断，应指出具体阻塞与负责范围，而不是只报告测试总数。

## 返工复验记录：2026-11-17（开发侧）

本节记录按“开发交接”完成后的复验证据，不改变上文历史判定。除用户决定暂缓的 C9/C10、以及范围外的 C21/C22/C25 外，退回项均已修复。

逐项结果：C4 修正嵌套条件未命中继续外层 default、显式 null 拒绝与数组/非法 target 语义，26 个 plugins 用例；C19 改为部署 route 身份，用户自建 provider 恢复可编辑与自有模型，429 个组件/表单用例；C5 重启失败回抛、pending 按 bundle 分离、busy 拒绝，374+168 用例；C6/C14 定义 dsh-prepared-bundle/v1 闭包记录并在操作层做身份/所有权检查，proven 闭包用打包 pnpm --offline，客户端展示 proven/not-proven 与问题清单并回传 inspect 期望，282+380 用例；C11/C16 结构化 ChangeRecovery、epairBundle（离线重装并校验记录版本）、Plugins 页 Repair 动作、条件性凭据文案，30+179+76+394 用例；C20 启动绑定工作区、首根变化受控重绑、移除后拒绝，47 用例；C1 的 Office payload 输入与 C23 的 Node 预检已修，公司首次配置 Configure Company Endpoint + 空 model 占位 + setProviderModel 写回 dsh.llmModel 已接通，51+441 用例。apps/vscode 全量 27 文件 246 测试通过。 构建与产物：pnpm run build:artifacts 8/8 通过（362 client artifacts）；pnpm run build:check host 与 client 聚合均通过。checkout 无 .git，构建使用 DSH_CLIENT_COMMIT_HASH=0000000 合成标记。untime:standalone 完成（node 24.19.0、pnpm 11.28.5、Office payload digest、staged smoke 通过）。候选 VSIX 245 MB，sha256 \1f04c4c0da1dbe9c93d71bbb0e6d0d5f8f089a00e51052fdf4ec99c4c9588527\；解包到 \.tmp/vsix-check\ 后确认 node.exe、pnpm 入口、standalone 记录、primary-runtime、lib、dist 与 overlay 齐全，并用解包产物跑通 companion smoke（68 assets、workspace 绑定、settings mutate）。 为通过构建所做的范围外修正（均已记录）：补上 ui-deliverables 缺失的 SessionId 类型 import；三处测试类型错误改为显式类型/断言写法（repair 测试不再赋 undefined、Models 断言改用 	oHaveBeenCalledWith、sidebar inject mock 声明 disposer 返回类型）。

仍未验证：真实公司网关的 /models、401/403、SecretStorage→env 解析；VS Code GUI 点击、双窗口与真实替换包；C9/C10 仍暂缓，C21/C22/C25 不在本轮。
