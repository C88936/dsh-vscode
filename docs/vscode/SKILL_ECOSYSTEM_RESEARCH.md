# Skill 与插件生态调研（2026-12）

目标：给 DSH for VS Code 内置一套好用的 skill 与团队协作可视化插件，其余让用户自行安装；并评估与 Qwen4-35B-A3B 的适配。

## 一、结论摘要

**建议内置（6 个）**

| 优先级 | 项目 | 理由 |
|---|---|---|
| P0 | grill-me | 428 字节的纯提示词，零依赖，追问需求，对 MoE 小激活模型尤其有用 |
| P0 | skill-creator（自研或改写） | 元技能，让用户/agent 自己造 skill；上游 `anthropics/skills` 许可证不明确，建议自研同功能 |
| P0 | markitdown（薄封装） | 文档转 Markdown，后续所有文档类任务的入口；MIT |
| P1 | ui-ux-pro-max | UI/UX 设计智能，MIT，Python 脚本 |
| P1 | ppt-master | 生成原生 .pptx，MIT，依赖 python-pptx（VSIX 的 Office 载荷带 Python 3.12） |
| P2 | frontend-slides | 网页幻灯片，MIT，依赖 Node + Playwright（VSIX 自带 Node） |

**不建议内置**

- `guizang-ppt-skill`：**AGPL-3.0**，随 VSIX 分发有许可证传染风险；改成"用户自行安装"。
- `anthropics/skills` 原件：仓库没有标准 LICENSE（只有 THIRD_PARTY_NOTICES），法务不明确。
- `superpowers` 全量：20+ 子技能，上下文与维护成本高；建议只挑 3–4 个核心子技能内置，其余用户自装。

**团队协作可视化**：优先 `dsh-agent-team-gui`（MIT，可复用团队 + Run Center + Token 统计），备选 `dsh-agent-teams`（MIT，npm，DSH Web + Headless）。两者都声明面向 Web profile，需要在我们禁用了 `webserver` 的载体上做一次组合冒烟。

## 二、DSH 的 skill 机制（决定兼容性）

- 形态：目录 + `SKILL.md`，或扁平的 `<name>.md`；frontmatter 读取 `name`（kebab-case）、`description`、`disable-model-invocation`、`user-invocable`（缺省 true）。
- 发现根：项目 `<projectRoot>/.dsh/skills`（rank 100），并默认加载 Claude Code、Cursor、Windsurf 等项目技能目录；用户根（`~/.dsh/skills`）；内置根 `$DSH_BUNDLED_SKILL_DIR`（rank 600）。
- 模型每次只看到 `name` + `description`，正文按需加载——描述写得好不好直接决定 Qwen4 会不会选它。
- Claude skill 的额外字段（`allowed-tools`、`license`）DSH 不读取；工具名需要映射到 DSH 的 `read`/`write`/`edit`/`bash`/`pwsh`/`run_code`。目录结构基本兼容，可直接放进 `.dsh/skills`。

## 三、候选 skill 清单

| 名称 | 来源 | 许可证 | 形态与依赖 | 作用 | Qwen4-35B-A3B 适配 | 建议 |
|---|---|---|---|---|---|---|
| grill-me | [mattpocock/skills](https://github.com/mattpocock/skills) | MIT | 纯提示词，428 B，零依赖 | 反复追问计划，直到达成共识 | 极好：短、步骤化，适合 MoE 小激活模型 | **内置** |
| skill-creator | [anthropics/skills](https://github.com/anthropics/skills) | 不明确 | 纯提示词 + 模板 | 造/改 skill | 好，但需自研替代以规避许可证 | **自研内置** |
| markitdown | [microsoft/markitdown](https://github.com/microsoft/markitdown) | MIT | Python CLI | PDF/DOCX/PPTX → Markdown | 好：脚本产出，模型只负责调用 | **内置（薄封装）** |
| ui-ux-pro-max | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | MIT | Python 脚本 + 设计知识库 | UI/UX 设计建议与生成 | 好：把设计决策交给脚本 | **内置** |
| ppt-master | [hugohe3/ppt-master](https://github.com/hugohe3/ppt-master) | MIT | Python（python-pptx） | 文档 → 原生 .pptx | 好：产物是文件，模型发挥空间小 | **内置，需验证 Python 依赖** |
| frontend-slides | [moon-fork/frontend-slides](https://github.com/moon-fork/frontend-slides) | MIT | Node + Playwright | 网页幻灯片，可导 PDF | 好；依赖 Node（VSIX 自带） | 内置（可选） |
| superpowers | [obra/superpowers](https://github.com/obra/superpowers) | MIT | 提示词框架 + 脚本，20+ 子技能 | 开发方法论：头脑风暴→计划→实现→评审 | 中等：技能多、上下文重；只挑核心子技能 | **内置子集** |
| impeccable | [tarrragon/claude](https://github.com/tarrragon/claude) | MIT | 提示词 + 参考 | 设计审查/打磨 | 好 | 用户安装或内置 |
| guizang-ppt | [op7418/guizang-ppt-skill](https://github.com/op7418/guizang-ppt-skill) | **AGPL-3.0** | HTML/JS 单文件幻灯 | 中文网页 PPT、封面、演讲模式 | 好（中文强），但许可证不适合内置 | **用户自装** |

## 四、Qwen4-35B-A3B 适配要点

- 上下文 1,048,576 / 输出 65,536（公司路由两族规则之一），长上下文够用；MoE 35B 总参、3B 激活，长链复杂推理弱于大模型。
- **优先脚本产出型 skill**：把生成逻辑放进 Python/Node 脚本，模型只做参数与调用，减少自由发挥。
- **指令要短、分段、有检查点**：每个 skill 开头给"何时用/何时不用"，步骤用编号，结尾给验收标准。
- **工具名映射**：Claude 的 `Bash`/`Read`/`Write`/`Edit` 要换成 DSH 的 `pwsh`/`bash`/`read`/`write`/`edit`；`WebFetch` 用 DSH 的 fetch 工具。
- **中文场景**：guizang 的中文排版最好但 AGPL；ppt-master 偏英文，可在 skill 里加中文模板与字体（Noto Sans SC 已随 VSIX 提供）。
- **为每个内置 skill 写一份 Qwen4 适配说明**（步骤拆解、模板、失败兜底），放在 skill 目录旁。

## 五、团队协作可视化候选

| 插件 | 来源 | 许可证 | 定位 | 形态 | 适配 VS Code 载体的风险 |
|---|---|---|---|---|---|
| dsh-agent-teams | [NanmiCoder/dsh-agent-teams](https://github.com/NanmiCoder/dsh-agent-teams) | MIT | 固定团队协议 + 14 个工具 + 实时 Web UI；DSH Web + Headless；npm `@nanmicoder/dsh-agent-teams` | bundle/patch | 中：声明 Web profile，可能依赖 `webServer` |
| dsh-agent-team-gui | [toolclub/dsh-agent-team-gui](https://github.com/toolclub/dsh-agent-team-gui) | MIT | 可复用团队：规划/实现/评审，DAG、Run Center、Token 统计 | 插件 + 客户端页面 | 中：Run Center 可能用服务端路由 |
| dsh-agent-team | [Contexera/dsh-agent-team](https://github.com/Contexera/dsh-agent-team) | MIT | opt-in 团队模式：任务认领、交接、他人验证 | npm `@contexera/dsh-agent-team` | 中：Web UI 任务卡片 |
| dsh-team-plan | [fengling375/dsh-team-plan](https://github.com/fengling375/dsh-team-plan) | MIT | 只读阶段视图，扩展原生 `agentTeam` 投影；`conversation.view` 槽位 | 纯客户端槽位 | 低：只注册槽位，无服务端依赖 |

**建议路线**：先用 `dsh-team-plan` 验证载体兼容（纯槽位、低风险），再试 `dsh-agent-team-gui` 的完整团队能力；如果它依赖 `webserver`，在 VS Code profile 里做适配（我们已禁用该行）。

## 六、内置与用户安装的方案

**内置**

- 目录：`apps/vscode/skills/`（随 VSIX 打包），启动时设 `DSH_BUNDLED_SKILL_DIR` 指向它，rank 600。
- 清单：每个 skill 一个目录 + `SKILL.md` + `README`（来源、许可证、版本、适配说明）。
- 开关：复用现有受管 Skills 页签（`ui-agent-preset` 的 ManagedSkillsTab），用户可单个禁用。

**用户自装**

- 全局：`~/.dsh/skills/<name>/SKILL.md`。
- 项目：`<workspace>/.dsh/skills/`；Claude Code 的 `.claude/skills` 默认也会被扫描。
- 插件市场：dshplugin.store / dshfind；本地 bundle 通过 Plugins 页安装。

**转换与审查**

- Claude skill 可直接改 frontmatter 后放入；检查 `allowed-tools` 并映射工具名。
- 每个第三方 skill 记录：来源 URL、许可证、版本/commit、审查人、审查日期。

## 七、风险清单

1. **许可证**：guizang-ppt 为 AGPL-3.0（内置分发风险高）；anthropics/skills 无标准 LICENSE；两者都不建议直接内置。
2. **依赖**：python-pptx、Playwright、markitdown 需要 Python/Node；VSIX 有 Node 和 Office 的 Python 3.12，但要逐项验证。
3. **安全**：skill 可以指示模型执行命令；第三方 skill 需要审查，内置要锁定版本。
4. **上下文**：superpowers 全量技能多，会挤占上下文；只内置核心子集。
5. **更新漂移**：第三方仓库更新快，内置后需定期复查。

## 八、下一步

1. 先内置 4 个：grill-me、自研 skill-creator、markitdown 封装、ui-ux-pro-max；各写 Qwen4 适配说明。
2. ppt 二选一并验证依赖：ppt-master（Python）或 frontend-slides（Node/Playwright）。
3. 团队可视化：先装 `dsh-team-plan` 冒烟，再评估 `dsh-agent-team-gui`。
4. 建立 `apps/vscode/skills/` 目录、版本清单和审查记录；把开关接到受管 Skills 页签。

## 九、已落地（2026-12-08）

内置目录 `apps/vscode/profile/skills/`（随 VSIX 打包，扩展宿主以 `vscode-bundled-skills` 提供者注册，根为 `<extension>/profile/skills`）：

| 技能 | 来源 | 许可证 |
|---|---|---|
| grill-me | mattpocock/skills | MIT |
| grill-me、grilling、ui-ux-pro-max、ppt-master、frontend-slides、markitdown、skill-creator、dsh-mcp-setup | mattpocock/skills、nextlevelbuilder、hugohe3/ppt-master、moon-fork/frontend-slides、自研 | MIT |
| ui-ux-pro-max | nextlevelbuilder/ui-ux-pro-max-skill | MIT |
| markitdown | 自研（CLI 可用时用 CLI，否则回退 document 工具） | MIT |
| skill-creator、dsh-mcp-setup | 原有自研 | MIT |

用户自装目录 `apps/vscode/skills-offered/`（不随 VSIX 分发）：superpowers 全量 15 个（MIT），保持上游原样（含 `superpowers:` 命名空间，安装时需去前缀）。

未下载：impeccable（首次运行联网下载二进制）、anthropics/skills（许可证不明确）。ppt-master 已内置：运行时自带 Python 3.12 + python-pptx 1.0.2，宿主已把该 Python 加入 PATH。`guizang-ppt-skill`（AGPL-3.0）按用户决定移除，避免侵权。

验证：`apps/vscode/tests/bundled-skills.spec.ts` 检查每个 `SKILL.md` 的 frontmatter、名称与大小。