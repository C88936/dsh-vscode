# DSH 在 VS Code 中的 61 项使用路径复查

日期：2026-11-17（按本次会话日期记录）。

结论：这 61 项已完成本轮按使用路径的复查，DSH 在 VS Code 中仍有实际问题，不能判为整体无问题。本轮新增 C24、C25；已有 C5、C9/C10、C21、C22、C23 的边界仍需处理。这里只记录，未修改产品实现。后续文件更新不加入本轮，也不重新计算待查队列。

需求口径：公司内网 API（URL、Key、模型及容量）、完整插件及替换能力、设置保存/重启、多窗口、离线 VSIX 交付。任务一 Office 验收保持关闭。

## 本轮新增的确定问题

### C24：公司提供商的只读规则误伤用户新增提供商（高优先级）

触发：VS Code profile 设置 deploymentOwnedProvider=true；用户已有自行添加的 pi-ai 自定义接口，打开“模型设置→编辑”。

原因：ProviderEditor.tsx:209 仅按 deploymentOwned 标志、pi-ai 布局和 declared=true 判断，没有匹配公司部署路由的身份。declared 表示没有内置目录的手动声明路由，不表示该路由由公司启动覆盖层拥有。ModelsSection.tsx:572 对每个编辑器传入同一标志。

结果：用户自己的 baseURL 被设置为 readOnly；ModelListEditor 的添加/发现/修改动作被禁用；ProviderEditor.tsx:374–375 改用 inheritedModels()，而用户路由的模型只在 user 层时，已保存模型不会显示。这是编辑器展示/可操作性错误，未证明已保存模型被删除或推理请求一定失败。

隔离组件复现复用项目的真实 ModelsSection、Store 和原测试夹具，设置 user-intranet + qwen-company，无公司 base 层：1 个用例运行，3 个软断言失败（地址应可编辑、模型应显示、添加应可用）。日志：.tmp/vscode-c24-review.log；结果：.tmp/vscode-c24-review-result.json。

建议后续修复：传入部署实际拥有的 route 身份，按该身份锁定字段；用户新增路线继续使用自己的模型与编辑动作。现有“deployment-owned list read-only”测试只证明传入 true 时会锁定，未证明归属判断正确。

### C25：Fetch 桥丢失标准 Request 对象中的请求信息（中优先级）

触发：插件以 transport.fetch(new Request(url, {method, headers, body, signal})) 调用，而不是把所有参数另传 init。

原因：webview/main.ts:222–255 只从 input 取 URL，方法/头/体/取消监听全部读取 init，方法缺省为 POST。bridgeUpload 使用相同类型入口，也应在后续修复中核查请求归一化；本次探针只对 requestFetch 给出确定结论。

实际探针提取冻结源码中的 requestFetch，注入消息接收器，不执行 HTTP：带 x-review 请求头及 payload 的 PUT 被转成 headers={}、无 body 的 POST；已 abort 的 Request 仍发出 fetch 消息。证据：.tmp/vscode-fetch-request-review.cjs 与 .tmp/vscode-fetch-request-review.json。

影响：使用标准 Request 调用方式的插件可能请求失败或无法按预期取消；不能据此认定当前全部对话请求失败。后续应归一化 input 和 init，再保留取消语义。

## 本轮复核的既有问题与改善

| 项目 | 当前证据与使用影响 |
| --- | --- |
| C21：独立进程响应不完整 | Host 产生 asset-result、upload-ack、upload-result、stream-uplink-ack，CompanionBridge 分派仍未转发这四类消息。附件可能一直等待，交互终端上行可能停在确认等待，动态块可能加载不完；普通 fetch 的二进制分支已补上。 |
| C23：首次启动检查错用 Node 候选 | 支持文件 host.ts:252 仍提前调用 resolveNodeExecutable(log)，未传已选择的随包/配置 Node。有效运行时在场而系统 PATH Node 不可用时，仍可能被前置检查挡住；已有模块探针保留。 |
| C5：重启和待重启状态 | 重启横幅已存在，但 extension.ts 的 restart 捕获失败后不抛出；调用方可将兑现的 Promise 当作成功。测试只 mock 重启 Promise 拒绝，无法发现这一跨层差异。先替换包再关闭/启用的 pending 丢失问题沿用已有探针与记录。 |
| C9/C10：多窗口共享数据与插件 | 工作区域启动 loadAll 后缓存，注册表按本进程旧 state 写回；单进程队列与会话独占写锁不等于跨进程注册表协调。共享插件维护也仍需一致的所有权机制。 |
| C22：插件包内资源 | 预准备只登记 JS entry/batch；同步 resolveAsset 对未映射图片/CSS资源仍返回原 URL；通用 materialize 也按 JS 路线处理。不能用详情图片分支替代通用包资源支持。 |
| C12：详情图片明显改善 | 新增 binary Fetch、base64、5 MiB 限制、MIME 检查、Blob URL 和节点移除回收，并有 companion binary fetch-result 转发。本轮不再把它写成“仍只有文本通道”；这不证明任意包资源问题已解决。 |
| 公司模型与账号 | VS Code 层关闭官方账号页/controller 和自动官方密钥引导；endpoint/model 的只读提示也已落地。C24 是其归属范围错误。 |
| 密钥共享写入 | credentials-local 确实使用文件锁内重读再修改，并有 watcher。不能把 C9 的工作区缓存问题泛化为“密钥写入也完全无锁”。SecretStorage 与托管文件优先级仍按既有记录处理。 |
| 离线打包 | 准备脚本已携带 pnpm、校验 Node、拒绝符号链接并在阶段目录验证；release 脚本做 standalone 校验。新增插件仍需要完整依赖或内网源，带 pnpm 本身不等于所有插件可以离线安装。 |
| 长对话/模型切换 | 容量与压缩按路由模型读取，有取消、溢出重试和持久化提交边界。本轮未确认新的 VS Code 专属缺陷；不能因测试通过推出任意公司模型容量配置正确。 |

## 61 项覆盖清单

范围固定于本轮开始保存的 .tmp/vscode-scenario-review-snapshot.json，共 41 个实现/脚本、3 个组合配置、11 个测试文件、4 个文案文件、2 个样式文件。实现检查使用路径的关键函数与分支，测试检查相关契约、夹具和断言，样式/文案检查所承载的 UI 行为。**这不是将 40,371 行全部逐行精读的声明，也不是全仓零缺陷保证。**历史全文阅读账本不凭本次定向复查批量改成 read。

| 序号 | 文件 | 本轮核查点 |
| --- | --- | --- |
| 1 | `apps/desktop-host/src/cli.ts` | Desktop 启动/CLI 的工具路径与 profile 共享边界；不视为 VS Code 点击验证。 |
| 2 | `apps/desktop-host/src/index.ts` | Desktop 启动/CLI 的工具路径与 profile 共享边界；不视为 VS Code 点击验证。 |
| 3 | `apps/vscode/profile/vscode.patch.yml` | 组合层顺序、持久化/模型/账号/联网默认值；覆盖层的实际启停。 |
| 4 | `apps/vscode/scripts/office-smoke.ts` | 打包/烟测的输入、运行时闭包、断言和退出条件；不重新执行 Office 验收。 |
| 5 | `apps/vscode/scripts/package-release.mjs` | 打包/烟测的输入、运行时闭包、断言和退出条件；不重新执行 Office 验收。 |
| 6 | `apps/vscode/scripts/package-vsix.mjs` | 打包/烟测的输入、运行时闭包、断言和退出条件；不重新执行 Office 验收。 |
| 7 | `apps/vscode/scripts/prepare-standalone-runtime.mjs` | 打包/烟测的输入、运行时闭包、断言和退出条件；不重新执行 Office 验收。 |
| 8 | `apps/vscode/scripts/sandbox-smoke.ts` | 打包/烟测的输入、运行时闭包、断言和退出条件；不重新执行 Office 验收。 |
| 9 | `apps/vscode/scripts/turn-smoke.ts` | 打包/烟测的输入、运行时闭包、断言和退出条件；不重新执行 Office 验收。 |
| 10 | `apps/vscode/src/host/bridge.ts` | Host Fetch、上传应答、上行确认、资源准备；C12/C21/C22/C25。 |
| 11 | `apps/vscode/src/host/companion-bridge.ts` | 子进程消息分派、关闭、Node 选择；C21，关联 C23。 |
| 12 | `apps/vscode/src/host/office.ts` | 入口和运行时路径兼容复查；任务一结论保持关闭。 |
| 13 | `apps/vscode/src/webview/main.ts` | 请求/上传/流/资源回执、图片观察器；C12 改善，C21/C22/C25。 |
| 14 | `apps/vscode/tests/office.spec.ts` | 用例目标、相关夹具和关键断言；区分 mocked 成功与跨层可用性，不宣称逐行精读全部测试。 |
| 15 | `packages/boot/app-boot/src/profile.ts` | profile 层序、已退役包清理、依赖解析与包选择持久化；C4/C7/C10。 |
| 16 | `packages/boot/plugin-manager/tests/manager.spec.ts` | 用例目标、相关夹具和关键断言；区分 mocked 成功与跨层可用性，不宣称逐行精读全部测试。 |
| 17 | `packages/boot/plugin-manager/tests/operations.spec.ts` | 用例目标、相关夹具和关键断言；区分 mocked 成功与跨层可用性，不宣称逐行精读全部测试。 |
| 18 | `packages/boot/plugin-manager/tests/package-reload.spec.ts` | 用例目标、相关夹具和关键断言；区分 mocked 成功与跨层可用性，不宣称逐行精读全部测试。 |
| 19 | `packages/boot/plugin-manager/tests/tools.spec.ts` | 用例目标、相关夹具和关键断言；区分 mocked 成功与跨层可用性，不宣称逐行精读全部测试。 |
| 20 | `packages/boot/plugin-market/tests/market.spec.ts` | 用例目标、相关夹具和关键断言；区分 mocked 成功与跨层可用性，不宣称逐行精读全部测试。 |
| 21 | `packages/bundle/base/cordis.patch.yml` | 组合层顺序、持久化/模型/账号/联网默认值；覆盖层的实际启停。 |
| 22 | `packages/client/ui-plugin-manager/src/client/locales.ts` | 中文失败、重启、密钥和占用提示与实现的对应关系；文案不作为执行成功证据。 |
| 23 | `packages/client/ui-plugin-manager/src/client/PluginManagerPage.module.css` | 窄栏宽度、溢出、滚动和弹窗约束；未由源码确认新的布局缺陷。 |
| 24 | `packages/client/ui-plugin-manager/src/client/PluginManagerPage.tsx` | 本地安装入口、替换确认、失败反馈和重启横幅；C5/C11/C14。 |
| 25 | `packages/client/ui-plugin-manager/tests/browser-plugin.client.spec.tsx` | 用例目标、相关夹具和关键断言；区分 mocked 成功与跨层可用性，不宣称逐行精读全部测试。 |
| 26 | `packages/client/ui-plugin-manager/tests/components.client.spec.tsx` | 用例目标、相关夹具和关键断言；区分 mocked 成功与跨层可用性，不宣称逐行精读全部测试。 |
| 27 | `packages/client/ui-plugin-manager/tests/header-scroll.client.spec.ts` | 用例目标、相关夹具和关键断言；区分 mocked 成功与跨层可用性，不宣称逐行精读全部测试。 |
| 28 | `packages/client/ui-plugin-manager/tests/manager-store.client.spec.ts` | 用例目标、相关夹具和关键断言；区分 mocked 成功与跨层可用性，不宣称逐行精读全部测试。 |
| 29 | `packages/client/ui-plugin-market/src/client/DiscoverSection.module.css` | 窄栏宽度、溢出、滚动和弹窗约束；未由源码确认新的布局缺陷。 |
| 30 | `packages/client/ui-plugin-market/src/client/locales.ts` | 中文失败、重启、密钥和占用提示与实现的对应关系；文案不作为执行成功证据。 |
| 31 | `packages/compaction/compaction-basic/src/index.ts` | 模型目标、容量、压缩提交、取消及溢出重试；未新增确定缺陷。 |
| 32 | `packages/compaction/compaction/src/index.ts` | 模型目标、容量、压缩提交、取消及溢出重试；未新增确定缺陷。 |
| 33 | `packages/session/session-persistence-jsonl/src/index.ts` | 恢复、独占写入、持久化和占用错误；会话锁不替代 C9 的共享注册表协调。 |
| 34 | `packages/session/session-persistence-jsonl/src/win32.ts` | 恢复、独占写入、持久化和占用错误；会话锁不替代 C9 的共享注册表协调。 |
| 35 | `packages/workspace/workspace/src/spec.ts` | 域格式、启动缓存、工作区列表/归档/置顶写入；C9。 |
| 36 | `packages/workspace/workspace/src/index.ts` | 域格式、启动缓存、工作区列表/归档/置顶写入；C9。 |
| 37 | `packages/storage/storage-domain/src/spec.ts` | 域格式、启动缓存、工作区列表/归档/置顶写入；C9。 |
| 38 | `packages/storage/storage-domain/src/index.ts` | 域格式、启动缓存、工作区列表/归档/置顶写入；C9。 |
| 39 | `packages/api/session-controller/src/agent.ts` | 恢复、独占写入、持久化和占用错误；会话锁不替代 C9 的共享注册表协调。 |
| 40 | `packages/client/ui-conversation/src/client/skeleton/InputBar.tsx` | 模型切换、错误展示、附件就绪门禁和发送/停止；关联 C21。 |
| 41 | `packages/client/ui-model-selection/src/client/index.ts` | 模型切换、错误展示、附件就绪门禁和发送/停止；关联 C21。 |
| 42 | `packages/client/ui-model-selection/src/client/ModelSelect.tsx` | 模型切换、错误展示、附件就绪门禁和发送/停止；关联 C21。 |
| 43 | `packages/client/ui-conversation/src/client/locales.ts` | 中文失败、重启、密钥和占用提示与实现的对应关系；文案不作为执行成功证据。 |
| 44 | `packages/client/ui-model-selection/src/client/locales.ts` | 模型切换、错误展示、附件就绪门禁和发送/停止；关联 C21。 |
| 45 | `packages/client/ui-primitives/src/DetailDocument.tsx` | Markdown 图片、动态模块/块和同步资源 URL；C12/C22。 |
| 46 | `packages/client/ui-settings-models/src/client/index.ts` | 账号和首次引导入口、公共配置注入；VS Code 关闭官方自动引导，归属标志关联 C24。 |
| 47 | `packages/client/ui-settings-models/src/onboarding-config.ts` | 账号和首次引导入口、公共配置注入；VS Code 关闭官方自动引导，归属标志关联 C24。 |
| 48 | `packages/client/ui-settings-models/src/index.ts` | 账号和首次引导入口、公共配置注入；VS Code 关闭官方自动引导，归属标志关联 C24。 |
| 49 | `packages/client/ui-settings-account/src/client/index.ts` | 账号和首次引导入口、公共配置注入；VS Code 关闭官方自动引导，归属标志关联 C24。 |
| 50 | `@deepseek-ai/dsh-account-controller`（源码已随版本移除） | 账号和首次引导入口、公共配置注入；VS Code 关闭官方自动引导，归属标志关联 C24。 |
| 51 | `packages/llm/llm-pi-ai/src/config.ts` | 模型容量、协议、密钥引用和配置验证；关联 C17/C19。 |
| 52 | `packages/client/ui-settings-models/src/client/DeepSeekOnboardingDialog.tsx` | 账号和首次引导入口、公共配置注入；VS Code 关闭官方自动引导，归属标志关联 C24。 |
| 53 | `packages/bundle/web-app/cordis.patch.yml` | 组合层顺序、持久化/模型/账号/联网默认值；覆盖层的实际启停。 |
| 54 | `packages/client/ui-settings-models/src/client/ModelListEditor.tsx` | 提供商归属、模型展示、编辑和发现；C24。 |
| 55 | `packages/client/modules/src/client/system.ts` | Markdown 图片、动态模块/块和同步资源 URL；C12/C22。 |
| 56 | `packages/client/tsdown.client.ts` | Markdown 图片、动态模块/块和同步资源 URL；C12/C22。 |
| 57 | `packages/client/ui-settings-models/src/client/ProviderEditor.tsx` | 提供商归属、模型展示、编辑和发现；C24。 |
| 58 | `packages/client/ui-settings-models/src/client/ModelsSection.tsx` | 提供商归属、模型展示、编辑和发现；C24。 |
| 59 | `packages/client/ui-settings-models/src/client/ModelRow.tsx` | 提供商归属、模型展示、编辑和发现；C24。 |
| 60 | `packages/client/ui-settings-models/tests/model-list-catalog.client.spec.tsx` | 用例目标、相关夹具和关键断言；区分 mocked 成功与跨层可用性，不宣称逐行精读全部测试。 |
| 61 | `packages/credentials/credentials-local/src/index.ts` | 密钥优先级、文件锁内重读写入、监听和销毁；区分 SecretStorage 与托管文件。 |

## 验证与复现边界

- 本轮使用代码评估、隔离组件与源码函数探针；没有要求真实点击 VS Code，也没有重做已关闭的 Office 验收。
- 上一轮 69 个测试文件的结果仍为 1158 通过、23 失败、3 跳过，扩展类型检查通过；本轮没有将它们重新宣称全绿，也未通过加超时或跳过测试掩盖失败。
- C24 是本轮新增的 1 个失败复现用例，不能与上轮不同测试集合简单混算。最初两次隔离配置未进入用例，最终包内夹具运行得到三个实际失败断言。
- 临时包内复现测试已移出原测试目录，保留于 .tmp/vscode-c24-review.package-fixture.tsx；未触碰原有测试和业务实现。若需重跑，将该夹具复制到 `ui-settings-models` 包的 `tests/` 目录并命名为该 C24 复现用例，再使用 .tmp/vscode-c24-review.config.ts；结束后移除该临时入口。
- C25 探针直接运行 .tmp/vscode-fetch-request-review.cjs，完全本地，不请求模型 API。

本轮 61 项的使用路径审查已收尾。后续处理对象是已记录的问题和失败验证，不再因为其他开发者更新文件而自动追加本轮阅读数量。
