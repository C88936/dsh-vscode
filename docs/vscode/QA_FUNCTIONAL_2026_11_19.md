# VS Code 功能与界面验证：2026-11-19

本记录是本轮测试方案及执行记录，接续 [0.1.0 验收记录](QA_0_1_0.md)。范围为已交付扩展的功能、界面、实际使用流程、效率和原生 diff。先冻结下面的操作与通过条件，再执行测试；本轮只记录问题，不修改产品、不重打包、不恢复定时任务。

## 测试依据与环境

候选为 `apps/vscode/release.json` 指定的 0.1.0，预期 SHA-256 为 `8123fa591c6188ea8f4defae2acd79b834572c36969be2d114fe3cf333ab8001`。执行前重新计算。已有 38 项用例及历史结果继续保留，本轮通过项只代表实际执行的层级。模拟网关、源代码单测、浏览器渲染和安装版桌面操作分别标记，不互相替代。仅使用隔离配置和测试目录，不调用真实公司模型，不读取个人凭据。

## 测试设计

| 编号 | 优先级 | 操作 | 通过条件与证据 |
| --- | --- | --- | --- |
| FV-01 | P0 | 核对包哈希，打开隔离 VS Code、DSH 及测试项目 | 版本与发布清单相符；真实聊天可见；记录启动日志与截图；启动失败则阻塞桌面依赖项 |
| FV-02 | P0 | 从变更卡依次打开新增、修改、清空和删除文本的 diff | VS Code 原生左右比较，左侧历史、右侧结果，空侧正确；磁盘和未保存缓冲区不被比较操作改写 |
| FV-03 | P1 | 比较中文、空格路径、CRLF、末尾换行、长行及多文件 | 文件标题、行号、增删色块、滚动和跳转清楚；语法显示实际检查；记录缺失项 |
| FV-04 | P1 | 连开超过 20 个比较、关闭再打开、重载扩展、模拟打开失败 | 打开中的比较保留，过期比较明确提示，失败不留下无效内容；单测与桌面结果分开 |
| FV-05 | P0 | 点击文件与指定行；不同项目双窗口分别跳转 | 打开源会话项目的正确文件和行，保留未保存编辑；找不到文件有明确反馈 |
| FV-06 | P0 | 新建会话、输入、发送、增量接收、停止、再次发送 | 草稿可编辑；每次输入只提交一次；停止后回到可输入状态，无旧输出串入下一回合 |
| FV-07 | P1 | 运行中切换会话、关闭重开视图、重启 Host | 草稿和历史归属正确；恢复无重复；断线、加载和失败状态可识别 |
| FV-08 | P1 | 240/320/400 px 侧栏，100/125/150% 缩放，亮暗主题 | 新会话标题、快捷键、菜单、输入框、滚动条不遮挡；鼠标和键盘均可操作；保留草稿与焦点 |
| FV-09 | P1 | 打开插件菜单与设置，Escape 关闭，缩窄后恢复 | 菜单不越界，关闭后焦点可继续操作，设置布局无水平遮挡 |
| FV-10 | P1 | 上传小文本和图片，检查成功、类型不支持及失败反馈 | 回执和界面状态一致，无虚假失败日志；附件内容与测试文件一致 |
| FV-11 | P1 | 模拟空模型、401/403、断线和超时，修改端点并重启 | 错误可操作；设置实际生效；密钥隔离；恢复后可继续使用 |
| FV-12 | P1 | 固定模型夹具，比较新配置与复用启动各 3 次 | 记录时间样本、中位数、范围与资源；沿用历史基线，不把 companion 就绪当界面就绪 |
| FV-13 | P1 | 固定 100 回合会话与双窗口，测切换、滚动、发送、首增量和停止 | 每项采 5 次并记录中位数、范围与内存；本轮目标：本地交互 ≤200 ms、停止界面反馈 ≤1 s；未达目标记录现象；没有实机样本则保持待测 |

P0 为核心流程阻断，P1 为主要能力或明显使用障碍，P2 为有替代路径的显示或诊断问题。测试未执行、被环境阻塞和产品失败分别记录。所有缺陷包含前提、步骤、预期、实际、影响、证据与复测条件；已有问题沿用编号，避免重复建项。

## 执行结果

| 用例 | 本轮结果 | 证据范围 |
| --- | --- | --- |
| FV-01 | 候选 SHA-256 与预期一致。隔离配置的日志记录 Workbench renderer 与 DSH 扩展激活，但桌面窗口清单没有该隔离窗口。桌面恢复的是其他项目的普通配置窗口，未在其中执行测试输入。 | 包校验通过；目标桌面操作受阻，不能据此断言扩展启动失败 |
| FV-02、FV-03 | 原生比较提供器对新增、删除、中文及空格标题、CRLF、末尾换行和 100,000 字符长行保留两侧文本；调用 `vscode.diff` 且不使用预览标签。 | 临时探针 8 项通过，其中 4 项复用历史保留测试、4 项为新增文本场景；真实颜色、语法、行号和磁盘缓冲区验收仍待桌面执行 |
| FV-04、FV-05、FV-07、FV-11 | diff、editor、chat-view、chat-view-reconnect、configuration、model-gate 六个文件 38 项通过。 | 源代码单测；不代表安装版桌面、真实公司网关已通过 |
| FV-02、FV-04 | 变更卡与产物两个组件文件 80 项通过。另一个 Host 消息探针 13 项通过，其中 12 项复用原视图测试，1 项复现大比较静默丢弃。 | 组件及 Host 消息层；新增 QA-BUG-05 |
| FV-08 | 本地 Chromium 样式夹具复现 QA-31：240 CSS px 下悬停，100%、125%、150% CSS 缩放分别裁切约 15、17、20 屏幕像素；320、400 CSS px 无此超出。 | 本轮本地复现；CSS 缩放不能替代 VS Code 整窗缩放 |
| FV-08 | 本地夹具复现 QA-32：四种宿主/页面亮暗主题组合均预留 15 px 滚动条；对照移除继承色后为 5 px。 | 本轮本地复现；实际 Webview 主题仍待验证 |
| FV-06、FV-09 | 工作区、草稿、插件菜单、设置的组合浏览器用例在 90 s 超时，未输出第一个工作区成功检查点。 | 执行失败，卡在哪一步尚未定位；不计为产品通过，也不凭此认定产品缺陷 |
| FV-10 | 沿用 QA-BUG-01 的既有上传回执与日志记录，本轮没有重新上传。 | 历史证据，待候选修复及 GUI 复测 |
| FV-12、FV-13 | 启动样本见下表；没有取得前台长会话、双窗口、发送、首增量和停止延迟样本。 | 不给出前台效率通过结论 |

## 启动效率采样

安装版 companion 的 6 次顺序启动样本如下。使用现有采样器和随包 Node，未固定系统 PATH；最后几次与小型文本探针和 Markdown 链接检查有短暂重叠。该组不能用于断言相对历史基线的性能回退，更不能替代界面就绪或用户交互延迟。

| 样本 | 配置 | 就绪时间 | 就绪工作集（字节） | 累计 CPU（秒） |
| --- | --- | --- | --- | --- |
| 1 | 新配置 | 33.423 s | 263946240 | 6.1875 |
| 2 | 新配置 | 5.351 s | 380923904 | 5.90625 |
| 3 | 新配置 | 5.439 s | 304173056 | 6.0000 |
| 4 | 复用配置 | 4.938 s | 294326272 | 5.671875 |
| 5 | 复用配置 | 5.321 s | 371380224 | 5.734375 |
| 6 | 复用配置 | 5.308 s | 351051776 | 5.84375 |

新配置中位数 5.439 s，范围 5.351–33.423 s；复用配置中位数 5.308 s，范围 4.938–5.321 s。沿用 QA-33 登记异常慢样本，不新建重复缺陷。首次 33.423 s 与历史 35.308 s 均属观测，尚无根因证据。采样器退出 0，按脚本在每次样本后发送 shutdown 并等待对应进程退出。命令为 `node .tmp/qa-vscode-010/qa-perf-companion.mjs`，日志 `.tmp/qa-vscode-010/fv-perf-companion.log`。

## 问题登记

### QA-BUG-05：大文本 diff 请求被静默丢弃

严重级别 P1，状态为已在源代码 Host 消息层复现，安装版变更卡端到端待验。前提为左右历史文本合计超过 4,000,000 个 JavaScript 字符。默认工作区变更捕获允许每侧 2 MiB，因此 ASCII 文本可以在捕获上限内触发此限制。

复现步骤：绑定真实 `DshChatView` 消息监听器，以测试替身提供 VS Code API 和 diff 执行器；先发送 `open-diff`，左右各 2,000,000 字符，确认执行器收到调用且返回成功；再发送左侧 2,000,001、右侧 2,000,000 字符的请求，观察执行器、回执和警告。

预期：大文本被明确拒绝并显示可操作提示，或成功打开原生比较；请求必须得到结算。实际：第二个请求没有执行 diff、没有任何 `open-result` 回执，也没有警告，100 ms 观察断言通过。源码中长度校验直接排除此消息，而 Webview 的 `requestHostOpen` 没有此类请求的超时，回调只会等待回执或传输关闭。因此变更卡的等待和文件回退无法正常完成。

证据为 [Host 校验](../../apps/vscode/src/view/chat-view.ts)、[Webview 等待逻辑](../../apps/vscode/src/webview/main.ts) 和 `.tmp/qa-vscode-010/fv-diff-limit.log`。复现器 `.tmp/qa-vscode-010/fv-diff-probe.mjs` 从现有测试构造独立探针，不修改产品。建议明确返回超限错误，并覆盖上限及上限加一的结算行为；修复后还需从安装版变更卡点击真实 ASCII 大文本并确认提示或比较。

### 已有缺陷与阻塞

| 编号 | 影响 | 本轮状态与下一验收点 |
| --- | --- | --- |
| QA-31，P2 | 窄栏新会话标题在快捷键出现时裁切 | 本地夹具再次复现；修复后测实际侧栏宽度、悬停、焦点、整窗缩放 |
| QA-32，P2 | 宿主与页面的滚动条样式不一致，占用额外宽度 | 本地夹具再次复现；修复后测实际 Webview 的亮暗主题及重开页面 |
| QA-BUG-01，P2 | 上传成功却记录失败，干扰诊断 | 本轮未复测，沿用原记录 |
| QA-BUG-02，P1 | 配置落盘但向导报告失败，中断首次设置 | 本轮未复测安装版，单测通过不关闭该缺陷 |
| QA-BUG-03，P0 | 未填可选容量时聊天启动被阻断 | 本轮未复测安装版，沿用原记录 |
| QA-BUG-04，P1 | 免密网关可发现模型但聊天选项为空 | 本轮未复测安装版，沿用原记录 |
| ENV-01 | 隔离 VS Code 未在可控制桌面显示 | 日志有 renderer 和扩展激活；不归因为 DSH。需要让同一隔离配置的测试工作区出现在可操作桌面后再验收 diff、快捷键、主题和聊天 |
| ENV-02 | 浏览器组合用例超时 | 保留日志；下一轮先定位启动、导航、目录选择的第一个失败步骤，不盲目增加超时或把它算作产品缺陷 |

## 命令与证据

以下路径相对仓库根目录。先在 `apps/vscode` 运行 `pnpm exec vitest run --config vitest.config.ts tests/diff.spec.ts tests/editor.spec.ts tests/chat-view.spec.ts tests/chat-view-reconnect.spec.ts tests/configuration.spec.ts tests/model-gate.spec.ts`，38 项通过。该次 pnpm 自动进行了依赖校验及 postinstall；本轮没有有意修改依赖清单。初次包哈希命令因工作目录重复拼接失败，随后以绝对路径重算通过。此副本无可用 Git 元数据，无法提供 Git 差异校验。

- `node node_modules/vitest/vitest.mjs run packages/client/ui-deliverables/tests/changed-files-hover.client.spec.tsx packages/client/ui-deliverables/tests/deliverables.client.spec.tsx`：80 项通过，日志 `.tmp/qa-vscode-010/fv-deliverables.log`。
- `node .tmp/qa-vscode-010/fv-diff-probe.mjs` 后执行 `node node_modules/vitest/vitest.mjs run --config .tmp/qa-vscode-010/fv-diff.config.ts`：13 项通过，日志 `.tmp/qa-vscode-010/fv-diff-limit.log`；其中边界探针通过表示缺陷被复现，不表示产品符合预期。
- `node node_modules/vitest/vitest.mjs run --config .tmp/qa-vscode-010/fv-content.config.ts`：8 项通过，日志 `.tmp/qa-vscode-010/fv-diff-content.log`。
- `node .tmp/qa-vscode-010/local-static-zoom.qa.mjs`：完成，日志 `.tmp/qa-vscode-010/fv-title-scrollbar.log`。
- `node node_modules/vitest/vitest.mjs run --config .tmp/qa-vscode-010/local-ui-vitest.config.ts .tmp/qa-vscode-010/local-product-ui.qa.ts`：1 项超时，日志 `.tmp/qa-vscode-010/fv-product-ui.log`。

`node --import tsx/esm scripts/verify-md-links.ts` 检查通过；最终结果见交接记录。定时任务维持原暂停状态。本轮启动但桌面不可见的隔离 VS Code 进程在结束时清理，不关闭普通配置窗口，也不改动其未保存文件。

本轮未改产品代码和 VSIX，因此没有重建、重打包或宣称新的构建检查通过；原生 diff 实机显示及前台效率仍保持未签核。

## 第二轮：设置与界面操作

用户要求继续验收界面和设置。本轮按以下顺序执行：先分段定位启动、设置、字体、工作区选择；再检查主题、语言、字号、字体、回车行为的修改、刷新与重新启动持久化；随后检查模型设置的正常和失败恢复、快捷键、工作区草稿、插件菜单与添加对话框；最后在仓库外安装原候选，验证真实 VS Code 入口。所有浏览器用例使用本地通信隔离，不调用真实模型；产品代码与候选包不变。

| 检查 | 实际结果 | 验收限制 |
| --- | --- | --- |
| 通用设置与字体窗口 | 1 项分段探针通过，真实构建客户端打开账号菜单、设置、更多字体设置；Escape 关闭设置和工作区选择窗口 | Chromium，不是 VS Code Webview |
| 设置及迁移 | `settings-chrome.e2e.ts` 与 `settings-import.e2e.ts` 共 20 项通过：栏目切换、两种关闭路径、窄屏导航、未来会话的权限默认值、主题、字号、正文/代码字体、忙时 Enter 行为、语言、刷新及新端口启动持久化、旧设置导入 | 不关闭安装版缺陷 QA-BUG-02 至 QA-BUG-04 |
| 模型与快捷键 | 三个规格共 25 项通过：模型提供商新增、无效输入拒绝、密钥与无密钥配置、模型选项和排序、取消、删除、配置错误恢复、中英文快捷键搜索和焦点返回 | WebKit 键盘排序 1 项因缺少 `webkit-2311/Playwright.exe` 执行失败；Chromium 对应用例通过，不归为产品缺陷 |
| 工作区与草稿 | 选择目录、编辑路径、确认并显示对应工作区通过；输入草稿后，1280/768/390 px 来回切换保留草稿且没有整页水平溢出 | 浏览器实际 DOM 与输入操作，未发送模型请求 |
| 插件页 | 1280/768/390 px 下菜单保持窗口内，ArrowDown 打开、Escape 关闭并返回焦点；添加对话框自动聚焦，空输入禁止安装，关闭正常；这些操作断言全部完成 | 最终整条用例因清理临时目录 EBUSY 失败，不报告为整条测试通过；未请求第三方安装 |
| 扩展设置逻辑 | settings、company-setup、model-select、restart 四个文件共 50 项通过 | 单测结果；不能替代实际扩展激活 |
| 真实 VS Code | 新建独立配置 `DSH QA acceptance 20261119`，打开测试目录；CLI 安装原 VSIX 成功，界面出现 DSH 入口；通过命令面板执行 `DSH: Open Chat` 后弹出命令不存在错误 | 发现 P0 的 QA-BUG-06；真实聊天、设置和 diff 依赖该问题修复，均未签核 |

分段探针本轮取得设置和工作区窗口截图，并在截图稳定后确认目录列表背景没有底层内容透出。第一张即时目录截图处于过渡动画中，不能作为显示缺陷。原 90 s 组合超时本轮未复现；工作区选择和草稿路径现已单独通过，不把原超时归因于产品，也不推断其确切原因。

### QA-BUG-06：仓库外安装缺少扩展入口所需依赖，无法打开聊天

严重级别 P0，状态为真实 VS Code 1.117.0 x64 已复现。候选仍为 0.1.0，VSIX SHA-256 与本记录预期一致。前提为扩展安装在仓库外，本轮实际路径为 `C:/Users/PC/.vscode/extensions/deepseek-ai.dsh-vscode-0.1.0`，独立 QA 配置只安装该扩展。

复现步骤：通过 VS Code CLI 在 `DSH QA acceptance 20261119` 配置安装原 VSIX，打开测试项目；按 Ctrl+Shift+P，在命令面板选择 `DSH: Open Chat` 并执行。预期为打开聊天视图，或进入首次配置。实际界面弹出“命令 DSH: Open Chat 导致错误”，内容为 `command 'dsh.open' not found`。扩展日志在激活时报告 `Cannot find module 'semver'`，引用扩展根下的 `lib/extension.cjs`；注册命令前激活已失败。

原 VSIX 与本轮安装的 `lib/extension.cjs` SHA-256 均为 `d2498321b8a276fe535f8a03d7690226045cd2b487e8f4e80fae05d54fcdd685`。该入口保留 `require("semver")`。原 VSIX 没有 `extension/node_modules/semver/package.json`，只有 `extension/runtime/node_modules/semver/package.json` 及 pnpm 内部的副本。Node 从入口文件查找依赖时不会下探 runtime。以已安装入口创建的模块解析器实际返回 `MODULE_NOT_FOUND`。

对照原仓库内隔离安装，入口文件哈希相同、扩展根同样没有依赖；但解析器实际找到仓库 `node_modules/.pnpm/semver@7.8.5/node_modules/semver/index.js`。因此此前仓库内安装的扩展激活证据受祖先目录依赖影响，不能用于认定干净机器安装可用。此前针对 companion 自身的结果仍仅适用于其实际测试路径。本轮没有给安装目录补依赖，也没有修改候选以绕过该问题。

证据文件为 `.tmp/qa-vscode-010/ui-installed-exthost-round2.log`、`ui-native-open-error-round2.txt` 与 `ui-installed-dependency-round2.json`；可运行 `.tmp/qa-vscode-010/ui-installed-dependency-round2.mjs` 重现两处安装的依赖查找对照。建议由开发修正扩展入口依赖交付，并在仓库祖先目录之外验证全新安装、激活与打开聊天；复测必须使用修复后的候选包，不能只在工作区内验证。

### 第二轮执行命令及证据

- 在 `apps/vscode` 执行 `node ../../node_modules/vitest/vitest.mjs run --config vitest.config.ts tests/settings.spec.ts tests/company-setup.spec.ts tests/model-select.spec.ts tests/restart.spec.ts`：50 项通过，日志 `.tmp/qa-vscode-010/ui-extension-settings-round2.log`。
- 使用 `.tmp/qa-vscode-010/ui-settings-round2.config.ts` 执行设置分段探针：1 项通过，日志 `ui-settings-round2.log` 与 `ui-settings-round2-stages.log`。
- 同一配置执行 `apps/web/tests/settings-chrome.e2e.ts apps/web/tests/settings-import.e2e.ts`：20 项通过，日志 `ui-settings-acceptance-round2.log`。
- 同一配置执行 `apps/web/tests/models-settings.e2e.ts apps/web/tests/models-settings-recovery.e2e.ts apps/web/tests/shortcuts.e2e.ts`：25 项通过、1 项缺浏览器执行失败，日志 `ui-model-shortcuts-round2.log`。
- 同一配置执行 `.tmp/qa-vscode-010/ui-workspace-round2.qa.ts`：初版工作区/草稿路径退出 0；追加插件菜单及对话框断言后，全部操作检查点完成，但 teardown 删除临时 `profiles/scaffold` 时返回 EBUSY，最终退出 1。日志为 `ui-workspace-round2.log`、`ui-workspace-round2-stages.log`，不重复累计前缀步骤数量。

**QA-TEST-01，Windows 测试清理失败。** 本轮插件菜单用例在成功关闭添加窗口后，清理 `C:/Users/PC/AppData/Local/Temp/dsh-web-e2e-ws-fEPzX1/.dsh-home/profiles/scaffold` 失败，错误为 EBUSY。没有证据定位文件锁的持有者，也没有证据显示产品交互失败。保留为测试设施问题，不能用操作检查点替代整条测试的失败状态。未强制删除该目录。

本轮截图位于 `.tmp/qa-vscode-010/`：`ui-settings-round2-general.png`、`ui-settings-round2-fonts.png`、`ui-workspace-round2-picker-stable.png`、`ui-workspace-round2-plugins.png`。桌面截图捕获仍报告 `FrameArrived timed out`，鼠标点击报告 `coordinate input geometry is unavailable`；键盘操作经后续刷新确认实际执行了命令面板和 DSH 命令，因此本轮 P0 有真实界面与扩展日志两项证据。该独立 QA 配置留作开发复现，普通项目窗口及其未保存文件未被编辑。

## 第三轮：用户截图核对与 diff 补测

用户截图显示 `DSH: Open Chat` 执行失败，弹窗内容为 `command 'dsh.open' not found`，与第二轮 QA 窗口的错误记录一致。本轮重新计算原 VSIX 和已安装入口的哈希，均匹配第二轮，未发现替代 VSIX。重新运行两处入口的依赖查找对照，仓库外依旧返回 `MODULE_NOT_FOUND`，仓库内依旧解析到仓库的 `semver`。QA-BUG-06 仍阻断安装版聊天、设置和原生 diff。

差异视图与差异数据两个组件规格共 13 项通过。Chromium 端到端回放第一次运行被中止，随后在首个失败时停止的配置下重跑。测试成功修改或新增三个文件，但第四个 `notes.txt` 未追加。回放日志显示当前 Windows Web 配置对录制请求中的 `bash` 返回 `UNKNOWN_TOOL`。将 Git Bash 加入进程 PATH 后仍得到同样的结果，缺失的是注册的工具。首个文件清单断言与会话快照比较失败，其余浏览器 diff 场景保持未验证。QA-TEST-02 记录该回放场景的 Windows 兼容问题，日志为 `.tmp/qa-vscode-010/ui-diff-round3-bounded.log`，组件检查日志为 `ui-diff-components-round3.log`。

## 第四轮：QA-BUG-06 修正版

正式宿主构建已将 `semver` 编入扩展入口。重建后的 0.1.0 VSIX SHA-256 为 `59870770a9f1de5589547939b926023b3fa11979eecd8d632bf5efc2c816f23c`，与更新后的发布清单一致。旧包与旧清单保存在 `.tmp/qa-vscode-010/pre-semver-fix/`，可按本记录开头的原哈希识别。随包 companion 启动检查通过，包括工作区、设置读取与变更保存。新版入口复制到仓库外且无法独立解析 `semver` 的位置，使用 VS Code API 测试替身可加载并导出 `activate`。扩展类型检查、五个规格的 47 项测试及构建的宿主和客户端聚合检查通过。

**QA-BUG-06 在修正版复验通过。** VS Code 1.117.0 将新包安装到仓库外的 `DSH QA semver retest` 配置。安装后的入口哈希与 VSIX 内一致。命令面板执行 `DSH: Open Chat` 后显示真实 DSH Webview、聊天输入框和 `ready` 状态，后台绑定 `qa-workspace-b`。该配置使用本机地址作为测试模型端点，本轮没有发送模型请求。设置入口已显示，但点击未取得坐标，键盘聚焦后 Tab 停留在 Webview 文档。设置的实机交互与原生 diff 仍待验。复测窗口保留。
