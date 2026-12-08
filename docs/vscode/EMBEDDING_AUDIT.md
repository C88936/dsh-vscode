# 项目验收与嵌入审计（alpha.4）

## 一、可点击的文件路径：设计与结论

现状：系统提示已经要求模型用 Markdown 链接引用文件，载体又通过 `openResource` 钩子把链接交给 VS Code 打开。链路的两段都在，缺的是**裸引用**——模型直接写 `E:\...\foo.ts`，或者写 `位置：cfOUP.cls：940-960（...）` 这种不带绝对路径、带行号范围的中文引用时，是纯文本，不可点。

**不是 skill 能解决的**：skill 只影响模型说什么，控制不了渲染。正确的位置是客户端文本到链接的转换 + 载体解析。

已实现第一步 `packages/client/ui-primitives/src/client/markdown/file-references.ts`：

- 识别 Windows 绝对路径、UNC、POSIX 绝对路径、工作区相对路径、裸文件名（带已知扩展名）；
- 行号支持 `:940`、`：940`、`:940-960`、`：940–960`，中英文标点都覆盖；
- 尾部标点（`，。；、）`）自动裁掉；
- 只返回路径、行号范围与是否绝对路径，解析交给载体。

测试覆盖用户给的例子 `位置：cfOUP.cls：940-960（sbcheckassignfoupcondition，单lotxxx路径）`，5 个用例通过。

下一步（载体侧）：

1. 在 Markdown 渲染的文本节点里调用它，把命中片段替换成链接；
2. 绝对路径直接 `openResource`；相对路径与裸文件名交给 VS Code：新增 `openFileReference({ name, line })` 钩子，宿主用 `vscode.workspace.findFiles('**/<name>')` 搜索（排除 node_modules），唯一命中就打开并定位行；多个命中弹 QuickPick；
3. 只在 transport 提供该钩子时启用，Web 保持纯文本；
4. 服务端提示继续保留，linkify 作为兜底。

这样即使 Qwen4 直接写文件名和行号，用户也能点击跳到具体文件的 940 行。
## 二、二开与 alpha.4 源码的耦合分析

| 类别 | 内容 | 耦合点 | 嵌入方式 |
|---|---|---|---|
| 即插即用（自有包） | `dsh-shell-guard`、`dsh-tool-fs-encoded-source` | 只依赖工具注册表/守卫接口 | 复制包 + 在 profile 挂行；升级时跟接口 |
| 即插即用（恢复页） | `ui-settings-plugins`、`ui-settings-plugin-inventory` | 槽位契约 `settings.plugins.tab` + bundle 挂载 | 复制包 + 槽位注册 + 生成 catalog |
| 载体专属 | 原生打开/diff、菜单测量、包资源、Markdown 媒体、受管 Skills/MCP 页签、版本行 | `__DSH_TRANSPORT__` 钩子、webview 渲染 | 需要 VS Code 载体；上游 Web 无意义，保留 fork |
| 深度耦合 | 公司模型路由（`ui-settings-models`） | 上游 provider 编辑器被重写 | 每版按新结构重放补丁，无法直接复制 |
| 深度耦合 | 离线插件安装 + 待重启（`plugin-manager`） | 上游列表/安装方法重构 | 补丁形式，跟随重构 |
| 深度耦合 | 共享宿主（`app-boot`）、内网裁剪（profile） | 启动链、组合层 | 部署层，跟着启动链走 |
| 深度耦合 | 全局 UI 默认（`ui-layout`/`ui-theme`/`ui-sidebar`） | 上游布局与主题 | fork 保留，冲突高发 |
| 构建/部署 | `apps/vscode/deploy`、VSIX 打包、CUA helper、skills | 运行时闭包 | 部署方案单独维护 |

结论：**能独立搬走的只有两个自有包和两个恢复页**；载体适配需要 webview 能力；公司路由、离线插件、共享宿主、全局 UI 属于补丁，必须随上游版本重放。后续若要把改动嵌入上游，优先把"载体专属"与"通用小改进"拆成 PR，深度耦合项继续留在 fork。

## 三、完整性检查

- VSIX 结构：`extension/lib`（扩展外壳）、`extension/profile`（组合补丁 + skills + encoded-source）、`extension/dist`（webview 资源）、`extension/runtime`（Node + DSH + Python + CUA helper）。缺一不可。
- skills：内置 8 个；`skills-offered` 20 个可下载；两者内容一致（内置副本刻意重复，供用户自装）。
- 已知缺口：`markitdown` CLI 未安装（走 document 工具回退）；GUI 全量有 6 个并行超时（单独跑通过）；UNC 白名单尚未实机验证。

## 四、GitHub 发布状态

三个仓库都存在且为 public：`C88936/dsh-vscode`、`C88936/dsh-plugin-skills-mcp`、`C88936/dsh-shell-guard`。

网络：git over HTTPS 被重置（`Connection was reset`）；SSH 22 端口可达，但本机没有密钥。可行路径：用 `gh`（已登录）生成并注册一个 deploy key，然后改用 SSH 推送。推送前必须先做脱敏（内网 IP、公司网关域名、共享路径、部署密钥、`docs/vscode` 内部记录、VSIX 产物等）。

## 五、清理记录

删除 `.tmp`（约 40 GB）与 `apps/vscode/.tmp`（约 5.3 GB）两个开发临时树；`dist/` 里的旧 alpha.2 VSIX 保留。
