# 内网导入清单（DSH 公司定制版）

本文是导入内网时唯一需要看的清单：安装包、技能、运行时、CUA、更新源和验收项都在这里。全部为当前版本的实际值，替换内部地址时按下文占位符说明修改。

## 一、总览

| 项目 | 内容 | 位置 |
|---|---|---|
| 安装包 | `dsh-vscode.vsix`，282.7 MB，扩展版本 0.2.3-alpha.4 | 构建产物 `apps/vscode/dsh-vscode.vsix` |
| 内置运行时 | DSH 0.2.3-alpha.4、Node v24.22.3、pnpm 11.28.5、Python 3.12.14 | 随 VSIX 的 `extension/runtime/` |
| 内置技能 | 8 个（见第三节） | 随 VSIX 的 `extension/profile/skills/` |
| 可下载技能 | 20 个（见第四节） | `apps/vscode/skills-offered/` |
| CUA helper | Windows x64 预构建 | 随 VSIX 的 `extension/runtime/cua/win-x64/` |
| 更新源 | 共享目录 + `release-feed.json` | 部署方自建，默认 `\\update-share\DeepseekHarness_VSCode` |

## 二、安装包

- 文件：`dsh-vscode.vsix`，296,455,766 字节（282.7 MB），49,808 个文件。
- SHA-256：`4d99b39184901eced549ac24fe106ff5bcddcfbfa5738d3f83e5c1166d9a2e37`。
- 安装：VS Code 扩展视图 → 从 VSIX 安装，或命令行 `code --install-extension dsh-vscode.vsix`。
- 要求：VS Code 1.96 或更新版本，Windows x64。
- 安装后侧边栏出现 DSH 视图；安装包自带运行时，目标机不需要 Node、Python、pnpm。

## 三、内置技能（8 个，随 VSIX）

| 技能 | 用途 | 触发方式 |
|---|---|---|
| grill-me | 对方案/设计做拷问式追问的用户入口 | 用户输入 `/grill-me` |
| grilling | 真正的追问流程，按轮次提问并给推荐答案 | 由 grill-me 加载 |
| ui-ux-pro-max | UI/UX 设计决策：布局、配色、字体、可访问性 | 说“设计界面/配色/布局” |
| ppt-master | 生成可编辑 .pptx、套模板、美化 | 说“做一份 PPT / 转成 pptx” |
| frontend-slides | 网页幻灯片，或把 pptx 转成网页 | 说“做网页幻灯片” |
| markitdown | PDF/Office/HTML 转 Markdown | 说“转成 Markdown” |
| skill-creator | 创建或修改一个持久化技能 | 说“做成技能” |
| dsh-mcp-setup | 配置已下载的 MCP 服务器 | 模型自动使用 |

依赖：ppt-master 使用运行时自带的 Python 3.12.14 与 python-pptx 1.0.2（已加入 PATH）；frontend-slides 导 PDF 需要 Node 与 Playwright，HTML 本身离线可用；markitdown 没有 CLI 时回退到 DSH 文档工具。

## 四、可下载技能（20 个，放在 `skills-offered/`）

内置技能的副本（装到其他机器用）：grill-me、grilling、ui-ux-pro-max、ppt-master、frontend-slides。

superpowers 15 个：brainstorming、writing-plans、executing-plans、systematic-debugging、test-driven-development、verification-before-completion、requesting-code-review、receiving-code-review、subagent-driven-development、using-git-worktrees、finishing-a-development-branch、writing-skills、using-superpowers、diagnosing-superpowers、dispatching-parallel-agents。

安装方法：

1. 用户级复制到 `%USERPROFILE%\.dsh\skills\<name>`；项目级复制到 `<项目>\.dsh\skills\<name>`。
2. 目录内必须有 `SKILL.md`，frontmatter 含 `name` 与 `description`。
3. 打开设置 → 内置插件 → Skills 确认技能出现；删除目录即卸载，无需重启。
4. superpowers 技能里的 `superpowers:` 前缀要去掉，DSH 使用裸技能名。

Qwen4-35B-A3B 适合 checklist 型技能（writing-plans、systematic-debugging、verification-before-completion、requesting-code-review）；brainstorming、subagent-driven-development 较长，建议按需安装，不要一次全装。

## 五、运行时与 CUA

- Node：v24.22.3，随包 `runtime/node.exe`。
- pnpm：11.28.5，随包 `runtime/node_modules/pnpm`。
- Python：3.12.14，Office 与文档技能共用；python-pptx 1.0.2 已装。
- CUA：`runtime/cua/win-x64/dsh-cua-windows.exe` 及依赖，profile 默认挂载 `cua-provider-registry`、`cua-windows`、`ui-cua`，使用 `standard` 预设，默认开启。
- 运行时清单：`runtime/standalone-runtime.json`（版本、Node 版本、Office 载荷摘要）。

## 六、更新源

- 共享目录结构：`<share>/release-feed.json`、`dsh-vscode-<version>.vsix`、`release.json`。
- 发布：运行 `apps/vscode/scripts/publish-share.ps1 -Share '<UNC 路径>'`，脚本会复制 VSIX、生成并校验摘要。
- 客户端：设置 `dsh.update.feedUrl` 指向共享目录；激活时检查一次，之后按 `dsh.update.checkIntervalMinutes`（默认 60）检查。
- UNC 白名单：检查前扩展会自动把共享主机加入 `security.allowedUNCHosts`；企业策略禁止写入时只记录日志，需要管理员手工加入。
- 升级：`DSH: Check for Updates` → 「安装并重载」，安装与重载一次完成；手动安装 VSIX 时 VS Code 自己的重启提示无法由扩展屏蔽。

## 七、部署步骤

1. 在一台能构建的机器上执行 `pnpm --filter @deepseek-ai/dsh-vscode run package:vsix`，产物为 `apps/vscode/dsh-vscode.vsix`。
2. 校验 SHA-256 与本文第二节一致（版本变化时更新本节）。
3. 把 VSIX 放到共享目录，运行发布脚本生成 `release-feed.json` 与 `release.json`。
4. 把 `dsh.update.feedUrl` 配到共享目录，分发 VSIX 给用户安装。
5. 用户首次打开 DSH 时选择工作区，确认模型列表来自公司网关。

## 八、验收清单

- [ ] VSIX 安装成功，侧边栏出现 DSH 视图。
- [ ] 新会话默认模型为 `Qwen4-low`，模型列表来自公司网关。
- [ ] 输入一个带文件路径的问题，回答里的路径可点击并跳转到对应行。
- [ ] `DSH: Check for Updates` 能找到共享目录里的新版本并完成安装重载。
- [ ] `security.allowedUNCHosts` 自动包含共享主机（或策略锁定时有日志）。
- [ ] 技能页能看到 8 个内置技能；从 `skills-offered/` 装一个后能在列表中看到。
- [ ] 让 DSH 生成一份 PPT，确认 ppt-master 可运行（Python 依赖已内置）。
- [ ] Computer Use 默认可用（首次使用按提示授权）。
