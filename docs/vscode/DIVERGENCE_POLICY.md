# 上游改动分类与维护规则

每次导入先按 [上游升级与自研差异审计](UPSTREAM_PATCH_AUDIT.md)核实官方标签和本地导入树，检查整仓差异，再按本页处理台账条目。

2026-12-02 生成。回答三个问题：我们对 DSH 的改动分几类、每类怎么处置、以后怎么升级和保养。

## 一、六类改动

| 类 | 含义 | 允许落在哪 | 升级时怎么办 | 长期去向 |
|---|---|---|---|---|
| L | 本地化/内网部署（公司网关、离线安装、编码读取、网络共享保护） | 优先配置与 profile 补丁；必须改源码时进独立包 | 重新生成 overlay，核对配置键仍存在 | 保持本地，或上游化成可配能力 |
| V | VS Code 载体适配（无 HTTP、原生打开、webview 样式） | `apps/vscode/**`；`packages/**` 只留接口与门控 | 接受上游文件，重放钩子 | 接缝上游化，实现留在载体 |
| G | 通用改进（与内网、VS Code 都无关） | `packages/**` 短期补丁 | 上游若已实现就删本地版 | 提上游 PR 后消失 |
| A | 开发过程残留（AI 改错再改回、编译补丁、空白噪声） | 不应存在 | 先删，减少冲突面 | 删除 |
| R | 恢复上游已删代码 / 复制上游实现 | 不应存在 | 先删或迁移 | 删除或迁到 `apps/vscode` |
| B | 构建与生成物（tsconfig、目录、清单） | 跟随上游结构 | 重新生成 | 保持最小追加 |

判断口诀：**能进配置的不进源码，能进载体的不进 `packages`，能上游的不留本地，删过的不恢复，复制的不算改。**

## 二、现有改动的归类

| 改动 | 类 | 处置 |
|---|---|---|
| 传输钩子 `openResource`/`openExternal`/`openDiff` | V | 接口留 `client/connection`，实现留载体 |
| 包资源枚举 `packageAssetReferences` | V | 上游化 |
| 菜单测量定位 | V | 上游化或随载体样式 |
| 原生打开外链/资源/整文件 diff | V | 保持门控 |
| 版本行读载体版本 | V | 保持门控 |
| 受管 Skills/MCP 页签 | V | 迁到独立插件，`ui-agent-preset` 只留注册点 |
| 图片媒体白名单 | V | 保持 |
| 侧栏宽度 224/238/48、收起保留导航 | V（全局生效） | 改成设置项或载体 CSS 变量 |
| 会话内容宽度自适应 | V（全局生效） | 同上 |
| `body{padding:0}` | V（全局生效） | 移到载体注入样式 |
| 主题令牌、Codex 外观、`appearancePreset` | V（全局生效） | 做成主题插件/外观包，不进设置 schema |
| 侧栏行样式、队列字体 | V（全局生效） | 载体样式变量 |
| Markdown 段落间距、行内代码墨色 | G/V | 上游化或载体变量 |
| 新建草稿 `fresh: true` | G | 上游化 |
| 离线 prepared bundle | L (+G) | 独立插件或上游化 |
| 允许空 npm CDN | L (+G) | 上游化 |
| 配置基线 `basePatches` | L (+G) | 上游化 |
| 公司模型路由展示 | L | 迁到 profile overlay / 独立设置页 |
| 编码读取包 | L | 保持独立包，跟随上游 `read` 变更 |
| shell-guard | L | 保持独立包 |
| 压缩 headroom、预设覆盖 | L（已正确） | 保持在 overlay |
| 公司端点与默认模型 | L（已正确） | 保持在配置 |
| `app-boot` 重合成兜底 | G | 上游化 |
| 整文件 diff `options.full` | G | 上游化 |
| MCP 工具描述 | G | 上游化 |
| Windows 子进程诊断 | G | 上游化 |
| liveshare 分类 | G | 上游化 |
| 恢复的 45 个 `ui-settings-*` | R | 删除，或搬进 `apps/vscode` |
| 8 个 `ui-primitives` 老路径改动 | R | 迁到 `src/client/*` |
| 复制 `read`/`grep` 的实现 | R | 改薄封装或上游 decoder 接口 |
| `Modal.tsx` 类型放宽、9 行注释空白 | A | 回退 |
| 8 处内联 `__DSH_TRANSPORT__` 断言 | A | 收敛到 `ClientTransportHooks` |
| `tsconfig.*`、`pnpm-workspace.yaml`、`.gitignore`、目录清单 | B | 合并后重新生成 |

## 三、已被证实的“AI 改错再改回”

- 一次合并提交：把侧栏宽度接受成上游 264/280/56，随后又改回 224/238/48；提交信息同时记录了一个已失效的 `ManagedMcpTab` 行被清理。说明合并丢失与残留都发生过。
- 一次提交：把 `present-open.ts` 的调用改回上游写法，说明此前的改写破坏了原调用约定。
- 一次提交：原生 diff “again”，是回归后的二次修复。
- 一次提交：合并后按 0.2.3 API 修编译，`Modal.tsx` 的类型放宽属于这一类残留。
- 交接记录记录的 slot `settings.section` 重复注册（恢复包与插件页抢同一个 id），是恢复决策直接引入的运行期错误。

这五类残留共涉及约 10 个文件，是 `A` 类的主要来源。

## 四、维护机制

### 1. 变动台账

新增 `docs/vscode/divergence-ledger.yml`，每条上游改动一行：

```yaml
- id: plugin-manager-offline-bundle
  category: L
  paths: [packages/boot/plugin-manager/src/local-bundle.ts]
  reason: 内网离线安装
  exit: upstream-pr        # upstream-pr | keep | migrate-apps | delete
  since: d8e0e5d351
```

### 2. 准入闸门

`apps/vscode/scripts/check-divergence.mjs` 已实现，与三方分类共用一套判定：

1. 以 `merge-base(HEAD, upstream/master)` 为基线、`upstream/master` 为上游；默认把工作区快照成一个 tree 再分类（未提交的清理也算数），`--committed` 只看 HEAD；
2. 只看本仓库改动的源码（`.ts/.tsx/.css`，不含测试与文档），每条必须在台账中匹配，未登记退出码 1；
3. `--strict-budget` 时比较源码改动数与冲突数，超预算退出码 2；预算由 `DIVERGENCE_BUDGET_SOURCE`、`DIVERGENCE_BUDGET_CONFLICT` 覆盖，默认 50 / 30；
4. `B` 类不参与“未匹配台账”告警，其余类别未匹配即提示台账过期。

在仓库根目录运行 `node apps/vscode/scripts/check-divergence.mjs --upstream <已核实的官方标签或提交>`。分类结果取决于对比引用和文件范围。整仓差异、导入树文件模式及真实合并冲突另行核对。

将官方发布标签、远端默认分支和本地基线提交分别记入交接记录。发布标签与默认分支指向不同提交时，按升级目标选定基线并记录差异。核对导入树时比较 Git blob 和文件模式，Windows 下也要核对符号链接和可执行位。正式合并记录应包含所选官方提交，临时快照可以用于验收内容。

升级前记录已交付版本的自研功能和验收用例。升级后逐项复验 VS Code 原生 Diff、离线插件安装和重启、公司模型设置、编码文件读取、主题及更新链路，同时跑受影响的上游用例。从同一验收源码树打包，使用隔离的 VS Code 安装目录复验。交接记录分别列出自动化、已安装环境和实际业务环境的验证结果。

### 3. 升级顺序（按类处理）

0. 先跑 `dryrun:merge`（真实 `git merge`，含重命名检测）与 `check:divergence`；`rehearse:merge` 只作上限参考，`plan:merge` 按真实结果生成处置清单。
1. **R/A 先清**：恢复包、老路径、类型放宽、空白噪声——每留一天就多一次冲突。
2. **B 再生成**：tsconfig、workspace、目录清单、slot/配置目录。
3. **V 后重放**：先接受上游文件，再按钩子重放；被上游移动的路径先搬。
4. **L 再核对**：重新生成 presets，逐条确认按 id 关的行仍存在（行被改名会静默失效）。
5. **G 最后裁决**：上游已实现的删本地，未实现的留补丁并挂 issue。
6. 验证矩阵：`apps/vscode` 单测、受影响包单测、composition smoke、快照与 e2e。

### 4. 债务预算

以真实合并为准（`dryrun:merge`）：冲突路径 ≤ 30（alpha.3 实测 **23**，其中源码 9）；与上游共有的源码改动 ≤ 60（当前 76，含未提交）。分叉自有的恢复包（45 个文件）与复制的 `read`/`grep` 不计入合并成本，但每季度复核是否仍需要——两者都不与上游冲突，代价是维护与搜索/行为一致性。

### 5. 准入规则

- 新的 `packages/**` 改动必须带类别、原因、出口，否则闸门拒绝。
- 不改全局默认值；给持久化 schema 加字段必须带默认值并登记台账，确属破坏性变更时另配升级指南；不恢复上游已删代码、不复制上游实现（已有例外见台账里的 `keep` 条目）。
- 载体样式只能进 `apps/vscode`，与 [README 的编辑边界](README.md#editing-boundary) 一致。
- 载体钩子（`__DSH_TRANSPORT__`）是跨 realm 边界：消费者只声明自己用到的钩子并校验回值，不合并成一个受信任的全局类型；钩子清单以本文件与 [UPSTREAM_EDITS.md](UPSTREAM_EDITS.md) 为准。
