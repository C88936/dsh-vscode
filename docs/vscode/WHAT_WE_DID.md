# 我们做了哪些改进和补充

English summary: this fork turns upstream DeepSeek Harness into a VS Code product for the company intranet. This document lists the capabilities it adds or changes for users, what each one is for, and what is verified. Source-level differences and the upstream-merge procedure live in [FORK_DIVERGENCE.md](FORK_DIVERGENCE.md).

## 一、一句话

上游 DSH 是"自带 CLI / Web / 桌面三种形态的通用 agent harness"；这个 fork 只保留一条产品线：**在 VS Code 里用 DSH**，并把内网需要的模型路由、离线运行时、编码读取、离线插件、更新分发补齐。

## 二、改进与补充清单

| # | 能力 | 做了什么 | 相对官方 DSH 的差别 | 入口 |
|---|---|---|---|---|
| 1 | VS Code 形态 | 扩展宿主 + 同级 companion 进程 + webview 客户端；DSH 应用在扩展旁启动，不监听端口、不起 sidecar | 官方是 Electron 窗口 + HTTP 服务；这里用 stdio JSON 桥把 DSH 页面装进 VS Code | 侧边栏 DSH 视图 |
| 2 | 多窗口共享 | 同一 VS Code 全局存储下，多窗口共用一个 Host 与 Workspace 注册表；注册本窗口文件夹并只在该 Workspace 无会话时建初始空会话 | Web 形态每个进程一套 | 打开多个 VS Code 窗口 |
| 3 | 内网模型路由 | 预置 OpenAI 兼容网关地址、模型名、上下文窗口；启动时读网关 `/models`，成功列表缓存 15 分钟，失败回退预置模型；端点只读、模型与每模型容量可编辑 | 官方走 DeepSeek 官方 API 与账号体系 | `DSH: Configure Company Endpoint`、`DSH: Select Company Model` |
| 4 | 自动输出预算 | 网关不报输出上限时，按上下文的 1/16 估算，封顶 16,384 token；上下文未报时公司端点按 262,144、其他端点按 1,048,576 回退 | 官方依赖目录里的模型元数据 | 设置页模型卡片 |
| 5 | 压缩阈值 | 把压缩 headroom 从 65,536 调到 32,768，Standard/PTC/Cordis 的自动阈值落在窗口 80%（262,144 时 209,715） | 官方默认 65,536，256K 窗口只有 68.75% 可用；Minimal 仍保持上游值 | 预设层，用户无感 |
| 6 | 离线运行时 | VSIX 内置 Node（v24.19.0）、pnpm、DSH 运行时闭包和 Office 载荷（Python 3.12） | 官方安装包依赖 Electron 与安装器 | 装完即可用，目标机零依赖 |
| 7 | 编码读取 | 新增 `tool-fs-encoded-source`：先严格 UTF-8，失败后对 `.cls/.bas/.frm/.ctl/.pag/.vbp/.cs/.csproj` 回退 GB18030，工具名、参数、结果字段与原生一致 | 官方 `read` 只接受严格 UTF-8，GBK 源码读不出、搜不到 | 标准、PTC、Cordis 预设默认启用 |
| 8 | 离线插件安装 | 支持"准备好的本地 bundle"（`dsh-prepared-bundle/v1` 闭包记录 + 依赖 tarball + 完整性校验），带修复、待重启提示与失败恢复状态 | 官方插件市场需要能访问 npm 源 | Plugins 页选择本地目录/包 |
| 9 | 界面补充 | Skills 页签、MCP 页签、内置插件清单与 Internal customization 标签、本地 bundle 路径选择 | 官方 Web 形态没有这些内网维护面 | 设置 → 内置插件、Plugins 页 |
| 10 | 跨会话记忆 | 挂载 `@lixiangzhong/dsh-memory`，用户级与工作区级记忆落在 Markdown | 官方无内置长期记忆 | 记忆工具与设置卡片 |
| 11 | 外壳命令守卫 | `dsh-shell-guard` 在 `ctx.tools.guard()` 层拦截批量删除与磁盘操作；网络共享（含 X:/Y: 映射）只读不删 | 官方权限预设按调用审批，不拦具体命令模式 | 预设自动挂载 |
| 12 | 原生打开与差异 | 会话里的文件、外链、图片、Office/PDF 交给 VS Code 或系统打开；改动文件卡片用 turn-start / turn-end 全文打开原生 diff | 官方在页面内打开文件与审阅面板 | 聊天里的链接、改动文件卡片 |
| 13 | 外观风格 | Codex 风格预设：Noto Sans SC 正文、15px 侧栏标题、30px 行高、独立深浅色调色板、品牌字重；侧栏默认 238px / 最小 224px / 折叠 48px | 官方为固定 Web 样式 | 设置 → 外观 |
| 14 | 更新分发 | 共享目录 + `release-feed.json`；默认 `\\update-share\...\DeepseekHarness_VSCode`，激活时检查、之后每 60 分钟；提供 `publish-update.mjs` 与无需 Node 的 `publish-share.ps1` | 官方用应用内更新 | `DSH: Check for Updates`、`DSH: Install Update` |
| 15 | 内网裁剪 | 关闭 HTTP 前端、HMR、文件树、文档预览、终端面板、浏览器页、Office→PDF、账号与会话日志上传；目录选择改走系统原生对话框 | 官方 Web 形态包含这些面 | profile 补丁，用户无感 |
| 16 | 终端后端可选 | `local`（进程内沙箱 + 权限预设）或 `vscode`（VS Code 集成终端，无沙箱） | 官方只有自身终端 | 设置 `dsh.terminalBackend` |

清单只列产品可见的改进；源码级改动（改了哪些上游包、每处的合并风险）在 [FORK_DIVERGENCE.md](FORK_DIVERGENCE.md) 的 4.4 节。

## 三、内网部署需要准备什么

- Windows 10/11 x64，VS Code 1.96 或更新。
- 一个 VSIX：`code --install-extension dsh-vscode.vsix`，重载窗口。
- 一台可达的 OpenAI 兼容网关（内网地址即可）。
- 目标机**不需要** Node、pnpm、Python、Git 或任何语言运行环境；运行时都在 VSIX 里。

## 四、第一次使用要配什么

模型地址与模型名由部署方预置；公司版通常只需要一把 key。三种放法任选：命令 `DSH: Set Private Endpoint API Key`（进 VS Code SecretStorage，推荐）、机器环境变量 `DSH_LLM_API_KEY`（IT 统一下发）、工作区 `.env`（明文，慎用）。

| 设置 | 默认 | 含义 |
|---|---|---|
| `dsh.providerMode` | `openai-compatible` | 私有网关；`deepseek` 改走官方 API |
| `dsh.llmBaseUrl` | 公司网关 | Chat Completions 根地址 |
| `dsh.llmModel` | 公司模型 | 首选模型，发现不到时的回退 |
| `dsh.llmApiKeyEnv` | `DSH_LLM_API_KEY` | 承载 key 的环境变量名 |
| `dsh.llmContextWindow` | 0（自动） | 模型没报上下文时的回退窗口 |
| `dsh.llmMaxTokens` | 0（自动） | 输出上限，0 表示按发现值或 1/16 估算 |
| `dsh.terminalBackend` | `local` | `local` 受沙箱约束，`vscode` 用集成终端（无沙箱） |

排查用两条命令：`DSH: Show Diagnostics`（模式、运行时版本、工作目录、路由、key 状态、shell 后端）与 `DSH: Show Log`。

## 五、从源码编译一个 VSIX

需要一台有 Node.js 24.22.3 及以上、pnpm 11.x 的构建机（只有构建机需要，使用方不需要）：

```powershell
node apps/vscode/scripts/bootstrap-vscode.mjs
```

它依次做依赖安装、产物构建、扩展打包、Office 载荷准备、运行时装配和 VSIX 打包，最后打印路径、大小和 SHA-256。完全离线时先在有网机器准备、再拷进内网的步骤见 [SELF_DEPLOY.md](SELF_DEPLOY.md)。

发布新版本时先升版本号：`apps/vscode/package.json` 与 `packages/bundle/base/package.json`（`@deepseek-ai/dsh-base`）必须一致，再重建运行时并执行 `package:release`。更新分发的格式与上传步骤见 [INTRANET_UPDATE.md](INTRANET_UPDATE.md)。

## 六、验证到什么程度

已在本机验证或记录：

- 从干净检出用一条命令构建出 VSIX；当前产物 309,275,853 字节，SHA-256 `1e0c03ae…b538`，内置 Node v24.19.0、pnpm 11.28.5、Office 载荷 Python 3.12.14。
- 在隔离的 VS Code 用户目录里安装后扩展激活、命令出现、DSH 视图渲染出中文界面，首次打开视图启动 companion 并初始化 profile、home、connections。
- 用 mock 模型跑通过完整回合：预设挂载后模型可见三十余个工具，工具调用被执行、结果回灌、助手回复产生、会话落盘。
- 扩展侧测试与类型检查通过（最近记录：61 个测试文件、522 个用例；`smoke:composition` 以 23 个 bundle 起组合）。
- 编码读取的工具名、参数与结果字段由 `composition.spec.ts` 和读/搜用例覆盖；GBK 文件的实际读取在测试夹具里验证。
- 更新清单的生成与读取：PowerShell 版生成的清单通过扩展自带解析器和 `publish-update.mjs --verify`。

未验证（需要真实网关、真实屏幕或真实共享盘）：

- 真实模型在真实窗口里的流式对话、审批、终端交互、图片与文件附件、多窗口恢复。
- 公司网关的真实上下文窗口（当前 262,144 是回退假设）与压缩阈值的实际触发。
- 共享目录上的完整发布链路（生成、拷贝、试点机升级、回滚）。

## 七、可能出错的地方

| 现象 | 原因 | 处理 |
|---|---|---|
| `Node ... or newer is required` | 构建机 Node 低于 24.22.3 | 换 Node 版本；使用方机器不需要 Node |
| `spawnSync pnpm ENOENT` / `EINVAL` | Node 不能直接 spawn Windows 的 `.cmd` 垫片 | 用仓库里的 `bootstrap-vscode.mjs` |
| `EPERM ... mkdir ...\Temp\...` | companion 沙箱以扩展目录为根，存储落在系统 TEMP 时要额外 ACL | 保留默认的 `.tmp/companion-smoke` 存储位置 |
| `the Office authoring payload is missing` | 跳过了 Office 载荷准备 | 不加 `--skip-office`，或传入已准备的载荷 |
| `ERR_PNPM_NO_OFFLINE_...` | 离线商店缺包 | 在有网机器重跑 `pnpm install` 后拷 `.pnpm-store` |
| 模型请求 401 / 连接被拒 | 网关地址、端口或 key 不对 | `DSH: Show Diagnostics` 看路由与 key 状态 |
| `web_search` 失败 | 该工具走公网 | 内网预期失败，不影响本地文件与命令工具 |
| 命令执行报沙箱授权失败 | Windows 标准用户下的 ACL 问题 | 先用 `read-only` 验证，再报告具体错误 |
| 不出现更新提示 | 清单版本不高于已装版本，或 `dsh.update.feedUrl` 为空 | 升版本号后重发；见 [INTRANET_UPDATE.md](INTRANET_UPDATE.md) |

## 八、已知限制

- 没有浏览器自动化：本包没有打 browser-use，模型看不到网页渲染结果。
- 没有 LSP：代码补全与跳转来自 VS Code 自己的扩展，不来自 DSH。
- 没有容器：沙箱是进程级的，不提供整机隔离或可重置工作区。
- 记忆插件用 `@lixiangzhong/dsh-memory` 而不是 `dsh-memory-palace`：后者硬依赖 HTTP 服务器，本组合没有。
- 侧栏、右侧面板、文件树等 Web 形态界面被关闭，文件打开走 VS Code 自己的编辑器与 diff。
- Minimal 预设保持上游的读工具与压缩 headroom；编码读取和 32,768 headroom 只作用于 Standard/PTC/Cordis。
- 内网版与公开版只差默认值（网关地址、模型名、上下文窗口）；内网版不要上传到公开仓库。
