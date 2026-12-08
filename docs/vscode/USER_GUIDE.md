# DSH 介绍与公司定制版说明

## 一、DSH 是什么

DSH（DeepSeek Harness）是一个开源的 AI 编程 Agent 运行时。它把模型接入、会话、工具、技能、插件和界面按插件方式组合起来，由 Agent 循环驱动：理解任务、调用工具、读取结果、继续执行，直到完成或需要人工确认。

DSH 的主要能力：

- **Agent 循环**：支持多步骤任务、失败重试和人工审批，执行过程完整记录。
- **会话**：每次对话持久化为会话日志，可恢复、搜索、分叉，关掉窗口后历史仍在。
- **工具**：文件读写与搜索、命令执行、后台任务、定时任务、子代理、工作流、Office 文档处理、待办与计划模式。
- **扩展**：插件、技能（Skills）、MCP 服务器，均按需挂载。
- **上下文管理**：接近上下文上限时自动压缩并保留摘要，继续对话。

DSH 上游提供 CLI、Web 和桌面三种形态；公司定制版使用其中的 VS Code 形态。

## 二、公司定制版是什么

公司定制版是一个 VS Code 扩展（VSIX），基于 DSH 0.2.3-alpha.4，面向公司内网环境打包。安装包内置完整运行时，包括 Node v24.22.3、pnpm 11.28.5 和 Office 载荷（Python 3.12.14），安装后不需要额外准备 Node、Python 或语言运行环境。模型请求发往公司内网的 OpenAI 兼容网关。

DSH 应用在 VS Code 扩展旁以独立进程启动，页面通过 stdio 桥接渲染在侧边栏，不监听 HTTP 端口，也不需要 sidecar。

## 三、功能与定制内容

### 1. 安装与运行时

- 安装包为单个 VSIX（约 283 MB），安装后侧边栏出现 DSH 视图。
- 运行时随包分发：Node v24.22.3、pnpm 11.28.5、Office 载荷 Python 3.12.14。
- 目标机只依赖 VS Code 1.96 或更新版本。

### 2. 模型接入

- 预置 `openai-compatible` 路由，路由名 `company`，地址、模型名和上下文窗口由部署配置。
- 公司版首选模型为 `Qwen4-low`。网关列出它时，新会话默认用它。用户保存的模型选择优先。
- `your-extra-model-id`、`Qwen4-high`、`Qwen4-low`、`Qwen4-none` 和 `Qwen4-xhigh` 使用公司的现有模型路由。网关未上报容量时，这些 Qwen4 模型按 1,048,576 tokens 计算，其他公司模型默认按 262,144 tokens 计算。网关正常返回时，模型 ID 以它的列表为准；没有可用列表或缓存时，预置列表包含 `Qwen4-low` 和 `your-extra-model-id`。
- 模型列表按端点与凭据缓存 15 分钟，网络抖动时复用上一次成功列表。
- 上下文窗口：网关未提供时，公司端点按 262,144 token 回退，其他 OpenAI 兼容端点按 1,048,576 token 回退。
- 网关未提供输出上限时，公司端点按上下文的 1/16 分配单次输出预算，Qwen4 的上限为 65,536 token，其他模型的上限为 16,384 token。
- API key 保存在 VS Code SecretStorage，通过 `dsh.llmApiKeyEnv` 指定的环境变量传入运行时（默认 `DSH_LLM_API_KEY`）。

### 3. 编码读取

- 内置 `@deepseek-ai/dsh-tool-fs-encoded-source`，在 Standard、PTC、Cordis 预设中替换原生的 `read`、`grep`、`glob`，工具名、参数和结果字段保持一致。
- 判定顺序：字节序标记 → 按文件规则 → 严格 UTF-8 → 旧编码回退。
- 支持 GB18030 回退的扩展名：`.cls`、`.bas`、`.frm`、`.ctl`、`.pag`、`.vbp`、`.cs`、`.csproj`。
- Minimal 预设保持原生工具集。

### 4. 上下文压缩参数

- Standard、PTC、Cordis 预设的压缩预留调整为 `headroomTokens: 32768`（上游默认 65,536）。
- 自动压缩阈值取"窗口的 80%"与"窗口减去输出预算和预留"中的较小值；262,144 token 窗口对应 209,715 token。
- 摘要输出上限随预留值取值，压缩后的摘要请求仍在窗口内。
- Minimal 预设保持上游参数。

### 5. 插件与离线安装

- Plugins 页支持浏览、安装、启用、禁用和卸载插件。
- 内网环境支持"准备好的本地插件包"：包含 `dsh-prepared-bundle/v1` 闭包记录、依赖 tarball 和完整性校验，可在无外网条件下安装。
- 安装支持待重启状态提示，以及失败或取消后的恢复信息。
- 本地安装策略为 `require-record`，未携带闭包记录的本地包不会被当作可安装来源。

### 6. 内置插件

- `@lixiangzhong/dsh-memory`：跨会话记忆，用户级与工作区级记忆以 Markdown 保存，提供 `memory_add`、`memory_query`、`memory_status`、`memory_dream` 工具。
- `@deepseek-ai/dsh-shell-guard`：命令守卫，在工具执行前拦截批量删除和磁盘操作；网络共享路径（含映射盘 S:、P:）采用 `no-delete` 策略，读写与打开不受影响。

### 7. 界面

- 侧边栏默认宽度 238px，最小 224px，折叠轨道 48px。
- 外观提供 Codex 风格：正文 Noto Sans SC、侧栏标题 15px、列表行高 30px，深浅两套调色板分别定义。
- 设置 → 内置插件提供清单视图，标记内部定制项（编辑器集成、编码读取、命令守卫等）。
- Plugins 页包含 Skills 页签与 MCP 页签。
- 将项目 Skill 保存为 `<项目根目录>/.dsh/skills/<技能名>/SKILL.md` 或 `<项目根目录>/.agents/skills/<技能名>/SKILL.md`，并在文件开头的 YAML 区块填写 `name` 和 `description`。打开项目后的 Skills 页默认显示当前项目。新增文件后可点「刷新」，打开详情并点「在对话中使用」，补充任务后发送。个人和内置技能可切换到「全局」查看。
- 从仓库的子目录打开项目时，DSH 从该目录向上找到最近的仓库根，并从该根目录读取项目 Skill。独立文件夹使用打开的目录。

### 8. 文件打开与改动对比

- 会话中的文件、外链、图片和 Office/PDF 文件交给 VS Code 或系统默认程序打开。
- 聊天里的文件引用可直接跳转到对应文件的对应行。
- 每次改动的文件以卡片列出，点开使用 VS Code 原生左右对比查看 turn-start 与 turn-end 内容。

### 9. 多窗口

- 同一 VS Code 全局存储下的多个窗口共用一个 DSH 进程和一份工作区注册表。
- 窗口打开时注册本窗口文件夹；工作区首次进入时创建初始空白会话。

### 10. 更新

- 更新源为共享目录（默认指向公司发布目录），激活时检查一次，之后每 60 分钟检查一次；`dsh.update.checkIntervalMinutes` 可调整间隔。
- 共享目录包含一个版本命名的 VSIX 和 `release-feed.json`；清单字段包括版本、引擎范围、平台、文件名、大小、SHA-256 和发布时间。
- 发现新版本时状态栏提示，可选择"安装并重载"；安装前会停止旧的共享进程，会话与配置保留。
- 发布工具：`publish-update.mjs`（Node）与 `publish-share.ps1`（Windows PowerShell，无需 Node，直接读取 VSIX 内的清单信息）。

### 11. 命令与快捷键

| 命令 | 作用 |
|---|---|
| `DSH: Open Chat` | 打开 DSH 视图 |
| `DSH: New Session` | 新建会话 |
| `DSH: Search Sessions` | 搜索历史会话 |
| `DSH: Fork Session` | 分叉当前会话 |
| `DSH: Configure Company Endpoint` | 配置网关地址与 key |
| `DSH: Select Company Model` | 选择公司模型 |
| `DSH: Set Private Endpoint API Key` | 保存网关 key 到 SecretStorage |
| `DSH: Run Command in Terminal` | 在集成终端执行命令 |
| `DSH: Show Diagnostics` | 查看模式、版本、工作目录、路由与 key 状态 |
| `DSH: Show Log` | 打开日志 |
| `DSH: Restart Host` | 重启 DSH 进程 |
| `DSH: Check for Updates` / `DSH: Install Update` | 检查并安装更新 |

| 快捷键 | 作用 |
|---|---|
| `Ctrl+Alt+N` | 新建会话 |
| `Ctrl+Alt+K` | 搜索会话 |
| `Ctrl+Shift+F` | 分叉会话 |

### 12. 主要设置项

| 设置 | 默认值 | 说明 |
|---|---|---|
| `dsh.providerMode` | `openai-compatible` | 私有网关；`deepseek` 走官方 API |
| `dsh.providerRoute` | `company` | 私有路由名称 |
| `dsh.llmBaseUrl` | 公司网关 | Chat Completions 根地址 |
| `dsh.llmModel` | 公司模型 | 首选模型与发现失败时的回退 |
| `dsh.llmApiKeyEnv` | `DSH_LLM_API_KEY` | 承载 key 的环境变量名 |
| `dsh.llmContextWindow` | 0（自动） | 模型未报上下文时的回退窗口 |
| `dsh.llmMaxTokens` | 0（自动） | 输出上限，0 表示按发现值或 1/16 估算 |
| `dsh.terminalBackend` | `local` | `local` 受沙箱与权限预设约束；`vscode` 使用集成终端 |
| `dsh.update.feedUrl` | 公司发布目录 | 更新目录或 HTTPS 地址 |
| `dsh.update.checkIntervalMinutes` | 60 | 自动检查间隔，0 表示仅手动 |

## 四、使用入口

安装 VSIX 后，点击左侧活动栏的 DSH 图标，或执行 `DSH: Open Chat`。首次打开选择工作区文件夹，即可在输入框描述任务。文件引用、改动卡片、模型切换和权限模式都在同一界面内完成。

## 五、权限与安全

- 命令执行按权限预设放行：只读、工作区写入、完全访问。
- 批量删除与网络共享路径上的删除由命令守卫拦截；共享盘保持可读、可打开、可编辑。
- API key 保存在 VS Code SecretStorage，或由部署下发的环境变量提供。
- 会话、配置与记忆保存在本机扩展存储中。

## 六、版本信息

| 项 | 值 |
|---|---|
| 扩展版本 | 0.2.3-alpha.4 |
| 内置 DSH 运行时 | 0.2.3-alpha.4 |
| 内置 Node | v24.22.3 |
| 内置 pnpm | 11.28.5 |
| Office 载荷 | Python 3.12.14 |
| VS Code 引擎 | ^1.96.0 |
| 安装包 | `dsh-vscode.vsix`，约 283 MB |

## 七、文件引用与点击打开

回答里出现的文件路径可以直接点击：绝对路径、工作区相对路径，以及 `cfOUP.cls：940-960` 这种只写文件名加行号范围的引用，都会显示为链接。点击后在 VS Code 打开对应文件并定位到起始行；只写文件名时会在工作区里搜索，唯一命中直接打开，多个命中弹出选择。

行号支持中英文冒号与范围写法（`:940`、`：940`、`:940-960`、`：940–960`）。链接文本保持原样，不改变回答内容。

## 八、更新与技能

更新走 `DSH: Check for Updates` 命令：检查、下载、校验、安装和重载窗口在一次操作里完成，不需要先手动重启。共享目录作为更新源时，扩展会在检查前自动把共享主机加入 VS Code 的 `security.allowedUNCHosts`；如果企业策略禁止写入，则只记录日志。

技能分两类：内置 8 个（grill-me、grilling、ui-ux-pro-max、ppt-master、frontend-slides、markitdown、skill-creator、dsh-mcp-setup）；其余可下载技能放在 `skills-offered/`，复制到 `%USERPROFILE%\.dsh\skills` 或项目 `.dsh/skills` 后即可使用。第三方 superpowers 技能里的 `superpowers:` 前缀需要去掉，DSH 使用裸技能名。
