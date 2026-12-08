# 内网技能清单

本文列出内网发行版要安装/提供的技能，以及每个技能的用途与安装位置。内置技能随 VSIX 分发，用户不需要安装；其余从 `skills-offered/` 复制。

## 一、内置（随 VSIX，8 个）

| 技能 | 用途 | 触发方式 |
|---|---|---|
| grill-me | 对方案/设计做拷问式追问的用户入口 | 用户输入 `/grill-me` |
| grilling | 真正的追问流程，按轮次提问并给推荐答案 | 由 grill-me 加载 |
| ui-ux-pro-max | UI/UX 设计决策：布局、配色、字体、可访问性 | 说"设计界面/配色/布局" |
| ppt-master | 生成可编辑 .pptx、套模板、美化 | 说"做一份 PPT / 转成 pptx" |
| frontend-slides | 网页幻灯片，或把 pptx 转成网页 | 说"做网页幻灯片" |
| markitdown | PDF/Office/HTML 转 Markdown | 说"转成 Markdown" |
| skill-creator | 创建或修改一个持久化技能 | 说"做成技能" |
| dsh-mcp-setup | 配置已下载的 MCP 服务器 | 模型自动使用 |

依赖：ppt-master 需要 Python 与 python-pptx（运行时已内置 3.12.14 + 1.0.2，并已加入 PATH）；frontend-slides 导 PDF 需要 Node/Playwright，HTML 本身离线可用；markitdown 无 CLI 时回退到 DSH 文档工具。

## 二、可下载（放在 `skills-offered/`，20 个）

内置技能的副本（供用户装到其他机器）：grill-me、grilling、ui-ux-pro-max、ppt-master、frontend-slides。

superpowers 15 个：brainstorming、writing-plans、executing-plans、systematic-debugging、test-driven-development、verification-before-completion、requesting-code-review、receiving-code-review、subagent-driven-development、using-git-worktrees、finishing-a-development-branch、writing-skills、using-superpowers、diagnosing-superpowers、dispatching-parallel-agents。

这些技能是 MIT，可自由复制；安装到 DSH 时需要把文本里的 `superpowers:` 前缀去掉。

## 三、安装方法

1. 用户级：复制到 `%USERPROFILE%\.dsh\skills\<name>`。
2. 项目级：复制到 `<项目>\.dsh\skills\<name>`。
3. 目录内必须有 `SKILL.md`，frontmatter 含 `name` 与 `description`。
4. 打开设置 → 内置插件 → Skills，确认技能出现；删除目录即卸载，无需重启。

## 四、不提供的技能

- guizang-ppt-skill：AGPL-3.0，有侵权风险，不随产品分发。
- impeccable：首次运行联网下载二进制，内网不可用。
- anthropics/skills：仓库无标准 LICENSE，无法确认分发权利。

## 五、与模型的配合

Qwen4-35B-A3B 适合 checklist 型技能（writing-plans、systematic-debugging、verification-before-completion、requesting-code-review）；brainstorming、subagent-driven-development 较长，建议按需安装、不要一次全装，避免技能目录膨胀影响选择。
