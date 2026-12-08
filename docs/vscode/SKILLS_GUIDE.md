# 内置技能使用说明（Qwen4 参考）

本文记录 VSIX 内置技能的实测加载结果与使用方式，作为 Qwen4-35B-A3B 的提示参考。技能目录为 `apps/vscode/profile/skills`，宿主以 `vscode-bundled-skills` 提供者注册，随 VSIX 打包到 `extension/profile/skills`。

## 一、加载机制

- 模型每次只看到技能的 `name` + `description`，正文按需加载（`skill` 工具）。
- `model=false` 的技能只能由用户显式触发（如 `/grill-me`）；`user=false` 的技能只供模型使用（如 `dsh-mcp-setup`）。
- 用户自装技能放在 `~/.dsh/skills` 或项目 `.dsh/skills`；`apps/vscode/skills-offered/` 是供用户挑选的下载目录。

## 二、内置清单（8 个，实测全部可加载）

| 技能 | 干什么 / 什么时候触发 | 来源 | 许可证 | 依赖 |
|---|---|---|---|---|
| grill-me | 对计划/设计做拷问式追问（用户命令别名） | mattpocock/skills | MIT | grilling |
| grilling | 真正的追问流程，按轮次提问并给推荐答案 | mattpocock/skills | MIT | 无 |
| ui-ux-pro-max | UI/UX 设计决策：布局、配色、字体、可访问性、响应式 | nextlevelbuilder | MIT | Python 标准库 |
| ppt-master | 生成可编辑 .pptx、套模板、美化、加旁白 | hugohe3/ppt-master | MIT | Python + python-pptx |
| frontend-slides | 网页幻灯片，或把 pptx 转成网页 | moon-fork/frontend-slides | MIT | 导 PDF 需 Node/Playwright |
| markitdown | PDF/Office/HTML → Markdown | 自研封装 | MIT | 可选 CLI |
| skill-creator | 造/改一个持久化技能 | 自研 | MIT | 无 |
| dsh-mcp-setup | 配置已下载的 MCP 服务器 | 自研 | MIT | 无 |

`apps/vscode/skills-offered/` 是可下载的完整目录：内置的第三方技能在这里有副本，另放 15 个 superpowers 技能（brainstorming、writing-plans、systematic-debugging、test-driven-development、verification-before-completion、requesting-code-review 等），按需复制安装，不随 VSIX 分发。

## 三、怎么触发（用户话术 → 技能）

| 用户说法 | 触发的技能 | 说明 |
|---|---|---|
| "帮我拷问一下这个方案 / 反复问我直到清楚" | grill-me（用户）→ grilling | grill-me 是用户命令别名，模型不能自选 |
| "设计一个界面 / 配色 / 布局" | ui-ux-pro-max | 本地知识库检索 |
| "做一份 PPT / 把这个文档转成 pptx" | ppt-master | 建议明确说"用 ppt-master" |
| "做一套网页幻灯片 / 把 pptx 转网页" | frontend-slides | 明确说"用 frontend-slides" |
| "把这个 PDF/Word 转成 Markdown" | markitdown | CLI 缺失时回退 document 工具 |
| "把这个流程做成技能" | skill-creator | 写到用户或项目技能目录 |
| "帮我配置这个 MCP" | dsh-mcp-setup | 模型专用 |

需要头脑风暴、写计划、调试、评审这类方法论时，让用户从 `skills-offered/superpowers/` 安装对应技能（例如 `writing-plans`、`systematic-debugging`），安装后即可按同样方式触发。

## 四、重点技能说明

### grill-me / grilling

- grill-me 的正文只有一句"加载 grilling 技能"，流程在 grilling 里。
- 这不是 DSH 不支持技能互引：DSH 的 `skill` 工具支持指向另一个技能；之前失败是因为只打包了 grill-me、漏了 grilling。现在两个都在。
- 对 Qwen4：让用户输入 `/grill-me`，或直接说"用 grilling 拷问我"。

### ui-ux-pro-max

- 纯 Python 标准库脚本，实测：

```
python scripts/search.py "saas dashboard" --domain style
→ 命中 data-dense-dashboard 等 3 条
```

- 对 Qwen4：先 search 再落设计，不要让模型凭空编设计规范。

### ppt-master

- 完整性守卫实测通过：`python scripts/attribution_guard.py` → exit 0。
- 依赖运行时自带的 Python 3.12.14 + python-pptx 1.0.2（已在 PATH）。
- 含 13,099 个文件、38.2 MB 模板库，生成原生 .pptx。

### frontend-slides

- HTML 幻灯片可用离线；导 PDF 需要 Node + Playwright。
- 适合"网页分享/演示"，不产出 .pptx。

### markitdown

- 当前镜像没有 markitdown CLI（No module named markitdown）；技能回退到 DSH 的 document 工具。
- 内网有 pip 源时可安装 CLI 获得更好的 PDF/HTML 支持。

## 五、验证方法

1. 发现与加载：`SkillRegistry` + `FileSkillProvider` 扫 `profile/skills`，输出 8 条、正文长度非零。
2. 完整性：`ppt-master/scripts/attribution_guard.py` 退出码 0。
3. 数据检索：`ui-ux-pro-max/scripts/search.py` 正常返回。
4. 结构：`apps/vscode/tests/bundled-skills.spec.ts` 检查 frontmatter、名称、描述、体积与必需清单。
5. 打包：VSIX 内 `extension/profile/skills/` 条目数应与本地一致。

## 六、维护

- 上游技能更新时重新下载覆盖，然后重跑上面的 1–4 步。
- 新增/删除内置技能必须同步 `bundled-skills.spec.ts`、`profile/skills/README.md` 和本文。
- 内置只保留这一套；其余技能放 `skills-offered/`，避免技能目录膨胀和选择冲突。
