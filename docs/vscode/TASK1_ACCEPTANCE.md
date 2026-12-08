# 任务一验收记录

## 最终验收结论：通过（代码评估验收）

用户明确本次只针对任务一，以代码评估完成验收，无需实际操作 VS Code 或 Office/PDF 应用。本轮已补齐此前遗漏的入口、调用链、依赖挂载、错误返回和资源生命周期评估；按这一验收标准，任务一通过，可以收尾。此前仅因缺少真实点击而给出的“部分通过”结论由本节替代，不再以人工操作证据作为阻塞条件。

| 验收项目 | 代码评估与结论 |
| --- | --- |
| A1：Office 生成、编辑、渲染与导出 | 通过。准备脚本整体复制 primary-runtime，准备和独立打包均调用 verifyOfficePayload 检查；host 生成 office.patch 并传入 companion 的 extraOverlays，挂载 Office 技能和 workspace-dependencies；DOCX 技能通过 load_workspace_dependencies 获取包内 Python，渲染/导出使用注入的包内 Node 与 LibreOffice CLI。依赖从打包到模型工具入口形成完整调用链。 |
| A2：Office/PDF 打开、文本行号与缓冲区保护 | 通过。资源地址按 Session 工作区解析，Webview 的 openResource 经 postMessage 到 chat-view，再调用 editor.ts。文本使用 openTextDocument/showTextDocument 和 Range 定位，图片使用 vscode.open，Office/PDF 使用文件 URI 和系统关联应用；文件不存在、返回 false 或异常均进入失败结果与原生警告路径。没有保存或覆盖未保存缓冲区的调用。网页打开仍有独立的 HTTP(S) 限制。 |
| A3：历史 diff 与生命周期 | 通过。ChangedFiles 的按钮回调请求 readFull，API 将 full=1 转为 workspaceChanges.diff 的 full 选项，recorder 返回历史 before/after 文本，交给 Webview openDiff 和 DiffDocuments。每组只计数一次，打开中的请求和原生标签页引用均被保留，额外缓存 20 组已关闭比较；过期内容报错，真实空文本正常返回；UUID 防止重启后的旧 URI 指向另一组内容。没有回退到当前 Git/disk 文本。 |
| 移除 DSH 右预览并保留原生入口 | 通过。Webview 在加载 shell 前安装原生 transport；sidebar-right 检测该能力后，在注册右侧 seats 前返回，并保留资源导航服务。overlay 关闭 documentpreview/files/terminal/browser 和其预览转换器；deliverables 在原生模式不注册 changes-review 页签，无法提供文本比较时回退到文件打开。 |
| 移除语音专属能力，保留执行后端和许可材料 | 通过。deploy 依赖不含 voice/sherpa，旧 profile 仅过滤已退役 voice bundle；sandbox、terminal、Office 和 workspace-dependencies 仍在依赖闭包中。runtime-layout 筛除外平台 prebuild/PDB，同时校验必需运行文件和许可路径，未以删除通用插件生态换取缩包。 |
| 候选包与已评估代码的一致性 | 通过。沿用 SHA-256 为 `6c23e34dd1594bf3af4db8228d77e3f8f3cdd538fa4ed6ea81c6c1257047c64d` 的候选包。当前 editor、diff、chat-view、office 源文件与 extension.cjs.map 内嵌源码逐项一致；此前安装代码哈希与构建一致，产物身份与独立解压验证记录一致。 |

本轮仅阅读源码、配置和现有测试，并静态核对构建映射；没有运行界面、发送模型请求、重跑测试、修改产品代码或重新打包。此前实际执行的 77 项扩展测试、类型检查、构建、独立 Office 生成/修改/重读/导出/渲染和隔离安装结果保留为已有证据，不冒充本轮新执行结果。

适用条件：验收对象为当前 Windows x64 独立交付方案；Office/PDF 系统打开需要已关联的兼容应用，包内生成和渲染不依赖系统 Python/Office。Courier 缺失保留为字体兼容性记录，不宣称所有字体和排版均一致。真实界面和真实模型会话未操作是证据范围说明，不是本次代码评估验收的未完成项。公司 API、模型发现、插件导入、多窗口及其他任务不在本次结论范围内。

任务一验收收尾完成。本次没有改变其他任务或自动化状态，没有后台检查遗留。

## 三项问题修复复验（历史执行证据，2026-11-17）

该轮按用户要求开发 A1–A3，持续排查及每小时自动任务保持暂停。以下保留修复时的执行证据与当时的验收口径；当前最终验收结论以本文开头的代码评估结论为准。

| 问题 | 当前实现与已执行验证 |
| --- | --- |
| A1：Office 生成依赖 | 独立运行时包含固定版本的 Windows x64 Python 和全部 Office 库；准备与独立打包均校验平台、版本，并执行隔离的库加载及 DOCX/XLSX/PPTX 生成、编辑、保存和重新读取。缺少依赖时拒绝出包。安装包记录包含 payloadDigest。 |
| A2：Office/PDF 打开 | 文本仍由 VS Code 打开并定位行号；图片交给 VS Code 查看器；Office/PDF 文件经独立文件路径交给系统关联应用。外部网页仍只允许 HTTP(S)。文件缺失、无关联应用返回错误，无关联时提示安装或选择查看器。此路径不写入文件或未保存缓冲区。 |
| A3：历史 diff | 每组比较只计数一次；正在打开或被原生文本/diff 标签页引用的比较不淘汰，另按创建顺序保留 20 组已关闭比较。过期 URI 明确报错并提示从 changed-files 卡片重新打开。测试覆盖 45 组仍打开的比较、关闭后释放、空文件与过期内容的区分，以及打开失败后的清理，以及扩展重启后的 URI 隔离。 |

已执行：扩展类型检查通过；扩展构建通过；扩展 16 个测试文件、77 项测试通过；独立 Office 环境完整版本/库检查、文档重读、虚拟环境与 pip check 通过；合入 Office 依赖后的 companion 启动、设置保存、工作区绑定与会话可见性通过；Office smoke 发现并加载四个技能，确认 LibreOffice 路径；Markdown 链接检查通过（2,286 个文件）。

最终产物：`apps/vscode/dsh-vscode.vsix`，250,754,198 字节（239.14 MiB），35,456 项，展开 732,511,550 字节；SHA-256 为 `6c23e34dd1594bf3af4db8228d77e3f8f3cdd538fa4ed6ea81c6c1257047c64d`，与 `release.json` 一致。Office Python 为 3.12.14，payloadDigest 为 `9fcdcf32a193051ee13933c7ff5b9052a1c97f13fdc7d7b06a4eda13bb1884d6`。已使用 VS Code CLI 安装到隔离配置，安装代码哈希与本次构建一致；没有修改日常用户配置。

最终包已解压到仓库外的 `C:\Users\PC\AppData\Local\Temp\dsh-task1-fixed-8Uk1IV`。使用包内 Python、Node，设置空 PATH，实际完成 DOCX/XLSX/PPTX 生成、修改、保存和重新读取；DOCX 通过包内 LibreOffice 导出 18,140 字节 PDF（签名正确），并渲染出 1224×1584 的单页 PNG，已查看并确认修改后的文字可见。转换和渲染均报告 `missingFonts: ["Courier"]`，不能声称字体完全齐备或原生排版一致。解压后的 companion 使用包内 dist/runtime 启动，设置保存、工作区绑定与会话可见性通过。该验证是驱动脚本调用独立产物，不是真实模型会话，也不等同于干净机器验收。复验驱动与日志在 `.tmp/task1-extracted-smoke.mjs`、`.tmp/task1-extracted-smoke.log`、`.tmp/task1-fixed-smoke.json`。

受阻项：`node scripts/build.ts --scope artifacts` 在读取 Git 提交时失败，当前工作目录没有可用 Git 元数据；`node scripts/build.ts --scope check` 的 Host 检查通过，Client 检查因已有 deliverables/sidebar 测试声明和未生成的 native-open 类型输出失败。本轮没有修改这些包。全局 `verify-md-wrap` 仍报告 VS Code 文档既存的多行段落，新增段落保持一段一行。桌面控制组件在列举应用时返回 `failed to launch codex app-server: program not found`，因此没有完成新版安装窗口的真实点击、系统 Office/PDF 关联应用启动或真实模型驱动 Office 会话；不能据此宣布任务一整体验收通过。没有签名、发布、上传或恢复自动排查。所有本轮检查和打包进程均已结束。

## 初次验收记录（修复前，历史证据）

类型：验收参考。日期：2026-11-17（北京时间）。结论：部分通过，暂不接受任务一整体完成。持续排查任务保持暂停；本轮仅验收、隔离验证和更新文档，没有修复产品代码或修改真实用户配置。

## 范围与产物

按 [RUNTIME_COMPOSITION_REVIEW.md](RUNTIME_COMPOSITION_REVIEW.md) 中已经确认的要求验收：保留 Office 生成、编辑、渲染和导出；去掉 DSH 右侧展示并接入原生文件/行号/差异打开；移除语音专属能力；精简 Windows x64 运行包并保留执行后端和许可材料。不把任务四的公司接口、插件导入及多窗口全部缺口纳入本次完成标准。

本轮读取当前源码，重新运行定向检查，并将 `apps/vscode/dsh-vscode.vsix` 解压至仓库外的独立临时目录，使用其中的 Node 和运行依赖验证。交接记录中以前的界面测试属于开发方记录，不能冒充本轮复验。

| 产物信息 | 本轮结果 |
| --- | --- |
| SHA-256 | `528d750c8c63cf0cd57910ef288bf94498b8e2c4778170780971f03fe30b7678`，与 release.json 一致 |
| VSIX 大小 | 195,401,525 字节，约 186.3 MiB |
| ZIP 条目及展开字节 | 29,776 项；580,943,132 字节，约 554.0 MiB |
| 相对报告中的旧包 | 少 43,727,905 压缩字节；少 128,934,950 展开字节。旧包数值来自此前报告，未重新取得旧包验算 |
| 语音与平台筛查 | 未找到 sherpa-onnx、voice-input-bundle、PDB 或非 win32-x64 的 node-pty prebuild |
| 许可材料 | 294 个文件名以 license/notice/copying 开头的条目；布局校验同时检查必需许可路径。这不等于完整法律合规审计 |
| Office 生成依赖 | 不含 primary-runtime 目录 |

## 需要补齐的缺口

### A1：Office 生成与编辑未形成独立交付能力（高）

证据：实际 VSIX 不含 `runtime/primary-runtime`；[office.ts](../../apps/vscode/src/host/office.ts) 只在该目录的 runtime.json 存在且平台匹配时挂载 workspace-dependencies。Office DOCX 技能要求使用 load_workspace_dependencies 返回的 Python 与库，或已经配置好的环境。开发记录也明确承认未交付 authoring payload。本轮确认渲染、导出可执行，但没有证明无 Python/开发环境的同事能够生成和编辑文档。

影响：装好 VSIX 不代表已经保留完整 Office 工作流。不能用“技能能列出或读取”代替生成、编辑成功，也不能依赖验收电脑现成的 Anaconda 来通过独立交付验收。

修改方法：使用现有 primary-runtime 准备与挂载机制提供完整 Windows x64 解释器和依赖，并纳入打包校验；或者提供同等完整、受支持的离线生成环境。无需重建 Office 技能。随后在无系统 Python 的隔离环境中，通过实际 VS Code 会话完成生成 DOCX、修改一段内容、重新打开核对、渲染和导出 PDF。重新测量产物大小，保留许可文件。用户没有授权删掉生成要求来通过验收。

### A2：非文本成果没有合适的原生打开路径（高）

证据：[chat-view.ts](../../apps/vscode/src/view/chat-view.ts) 的 open-resource 对所有带 path 的资源调用 openFileInEditor；[editor.ts](../../apps/vscode/src/host/editor.ts) 无文件类型分派，统一调用 workspace.openTextDocument 和 showTextDocument。当前路径既没有适用于非文本成果的 vscode.open/openWith 分派，也没有系统文件打开的降级路径。失败时有警告，属于已有可保留机制。

影响：去掉 DSH 预览后，DOCX/XLSX/PPTX/PDF 等文件链接不能据此宣称已接上适合的本机查看器；文本打开成功或通用失败提示不足以满足已确认的非文本打开要求。这是源码调用链确认的缺口，本轮没有操作 Office 应用验证全部格式的实际表现。

修改方法：文本资源保留现有行号定位；非文本成果交给 VS Code 合适的编辑器，必要时使用明确允许的系统文件打开路径。保留外部网页只允许 HTTP(S) 的独立处理，不能直接放宽网页打开规则。对无关联应用、文件缺失和打开失败显示可行动提示。覆盖中文、空格路径、Office/PDF 和有未保存缓冲区的文本文件；打开不得自动保存或覆盖文件。

### A3：原生 diff 缓存过早清理且用空文档掩盖丢失（中）

证据：[diff.ts](../../apps/vscode/src/host/diff.ts) 每个比较分别为 before、after 调用 remember，两次都把同一个比较 id 加入 order。RETAINED=20 因此实际只能保留 10 个完整比较；第 11 个比较触发第一个比较的清理。provider 在内容找不到时返回空字符串。本轮对当前源码进行内存编译、注入最小 VS Code 替身：第一个左侧最初返回 `old first`，连续打开到第 11 个后，同一个 URI 返回 `""`。没有修改源码或用户文件。

影响：已有编辑器不一定立即变空，因为 VS Code 可以缓存已加载的文本；但延迟读取或重新解析旧 URI 时会收到空文本，可能误导为真实历史空文件。该行为不能用“缓存有上限”合理化。

修改方法：每个比较只登记一次，并按文档生命周期保留仍需读取的比较；无法再提供历史文本时应明确拒绝或重新取得原比较，不能返回伪造的空内容。覆盖超过 20 个比较、旧 URI 重读、关闭编辑器与资源释放。继续使用只读虚拟文档，不回退成当前 Git/disk 内容。

## 本轮通过的检查

| 检查 | 本轮证据与限制 |
| --- | --- |
| 扩展类型检查 | `node node_modules/typescript/bin/tsc -p apps/vscode/tsconfig.json --noEmit` 通过 |
| 扩展单测 | 在 apps/vscode 下执行 `node ../../node_modules/vitest/vitest.mjs run --config vitest.config.ts`：13 文件，60 项通过 |
| 原生资源适配 | native-open.client.spec.ts 和 native-apply.client.spec.ts：2 文件，13 项通过 |
| 聊天与成果卡 | chat-apply.client.spec.tsx、changed-files-hover.client.spec.tsx、changes-diff.client.spec.ts：3 文件，24 项通过 |
| 历史全文比较 | workspace-changes/tests/capture.spec.ts：1 文件，1 项通过 |
| 运行包布局 | 对解压目录调用 runtime-layout.mjs 的 validateRuntime，正常返回，必需运行文件及许可路径校验通过 |
| 仓库外 companion | 使用解压目录的 node.exe、companion.cjs、dist 和 runtime；9 个注入、68 个资源，工作区绑定/投影、会话可见、设置修改均为 true，退出码 0 |
| 原生终端 | 解压目录的 node-pty 使用系统 Windows PowerShell 执行固定标记命令，子进程退出 0 且读到标记；探针 Node 未自然退出，随后仅停止本轮独立解压目录中的该 Node。不能据此宣称终端全部生命周期已通过 |
| Office 导出 | 解压目录的 Node 和 LibreOffice CLI 将最小 DOCX 夹具转换为 PDF，backend=native、missingFonts=[] |
| Office 渲染 | 同一夹具渲染一页 PNG，1224×1584，missingFonts=[]；已查看图片，文本正常显示 |

共 98 项定向测试通过，没有运行全仓测试或覆盖率。测试选择中不存在的文件筛选未执行任何测试，不计入统计。未重新构建或重新打包，以免更换正在验收的产物；没有声称完成 build:check、会话快照或完整发布检查。

## 界面证据与验证受阻

本轮只读查看已有 `DSH isolated audit` 窗口，观察到 DSH ready(companion)、Webview 已加载、没有官方登录弹窗；页面停在选择工作区。这一窗口的安装包身份未重新核验，不能作为本轮固定 SHA-256 产物的全流程验收。尝试工作区入口时 UI 工具返回 coordinate input geometry is unavailable，未完成实际点击链。另一个 smoke 窗口处于最小化状态，未完成观察。没有发送模型请求、使用真实凭据或修改用户工作区。

声明的 Office skill-list smoke 通过 `node --import tsx/esm apps/vscode/scripts/office-smoke.ts --runtime <解压runtime>` 启动时，在 tsx 初始化遇到 uv_os_get_passwd ENOMEM，脚本未执行。直接调用打包 LibreOffice CLI 的渲染/导出结果是独立验证，不能替代技能发现或模型调用链。

仍需实际界面复验：本轮固定产物的首次安装/升级、文件与引用链接的行号、真实 changed-file 卡片到历史 diff、外部网页打开、非文本成果打开、语音入口缺席、没有 DSH 右预览，以及生成/编辑/渲染/导出的完整 Office 会话。三项 pending 插件警告（open-in-app、directory-picker、harness-dev-context）出现在隔离 companion；其依赖的 Web 服务已关闭，不能将 pending 当作这些功能已可用。本轮没有因这些非核心警告扩大整改范围。

## 复验顺序

先补齐 A1 的生成依赖和 A2 的非文本打开，修正 A3 的比较生命周期，再重新生成候选 VSIX。记录新 SHA-256，在隔离安装中完成上述界面路径；最后按实际新包重跑定向检查。保留当前通过的布局、文本打开、只读 diff、渲染导出及 voice 剪裁机制。不恢复任务四持续排查，不发布、签名或上传。
