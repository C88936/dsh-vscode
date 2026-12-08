# 升级到 DSH v0.2.3-alpha.4：交接说明

English summary: task brief for the next agent that upgrades this fork from upstream `dsh-v0.2.3-alpha.3` to `dsh-v0.2.3-alpha.4`, with the branch workflow, the merge rules, the risky files to re-read, the verification steps and the record updates required. The local history is the fork's decision record: keep it, split commits by theme, never rewrite it, and merge back into `main` only after the branch builds and tests pass.

## 一句话目标

把上游 **v0.2.3-alpha.4**（2026-12-05 发布）合并进来，让公司定制功能继续可用，并且**不把上游的新逻辑改回旧样子**。

## 工作方式（用户明确要求，违反同样算做错）

本地仓库是给自己看的工作记录，不是对外交付通道；历史保留、不重写：

- 不 rebase、不 squash、不 force-push。这些是远端协作的纪律，这里不需要。
- 升级走分支：`git branch backup/pre-alpha4` → `git checkout -b merge/alpha4` → 合并、解决冲突、构建与测试；通过后 `git checkout main && git merge --no-ff merge/alpha4`。失败就删掉 `merge/alpha4` 回 `main`，主线永远是能构建的状态。
- 提交按主题拆开：合并本身一个（`merge: upstream DSH 0.2.3-alpha.4`）；每个冲突处置一个，消息写明是"跟上游改我们的"还是"在上游加最小增量"；台账与文档单独提交。
- 动手前先 `git status`。工作树里可能有别人没提交的改动，确认归属再动，不要顺手 commit 或 checkout 掉。
- 台账与代码同批提交：改了上游文件就同步 `docs/vscode/divergence-ledger.yml`，再重跑 `.tmp/gen-cost-audit.mjs` 更新成本清单。
- 不为开源做任何准备。开源是将来另一次整理：导出干净的树、重新组织历史，不会推这个仓库。

## 铁律（违反其中任何一条都算做错）

1. **上游新结构优先**。可以改我们的代码去适配上游；不可以把上游的新判断、新分支、新接口改回旧版本的样子。
2. **最小增量**。必须在某个上游文件里加逻辑时，只做"加一段"，不动它已有的判断。
3. **行为不变**。合并前后，公司功能的表现必须一致；有差异要能解释成"上游有意改变"。
4. **先读再改**。每个冲突文件先读上游版本与我们的版本，判断是"跟着上游改我们的"还是"在上游上加一段"。
5. **一次一处**。每改完一个文件区域就跑相关测试，不要攒到最后。
6. **不允许为了让测试变绿而改断言**。测试描述行为；行为确实变了，要说明原因并同步改测试与文档。

## 进度（2026-12-07）

官方 alpha.4 发布标签和远端默认分支指向 `da0d9842537f4ce472691d53ad9467eaa5a0b0a8`。`merge/alpha4` 已解决 Git 冲突，30 个导入文件模式已匹配官方对象。官方基线差异检查覆盖 119 个登记的自研源码路径，核心与会话源码无差异。当前合并仍在工作树，合并父提交是此前建立的导入快照。已验证 VSIX 的版本、Windows Computer Use 辅助程序和隔离安装。构建、测试、包摘要及尚未验证的流程见 [READINESS_HANDOFF](READINESS_HANDOFF.md)。

## 当前状态

| 项 | 值 |
|---|---|
| 现行版本 | `0.2.3-alpha.3`（合并提交 `78bc34027f`） |
| 目标版本 | `dsh-v0.2.3-alpha.4`（2026-12-05，预发布） |
| 工作分支 | `merge/alpha4`，`main` 保留升级前版本 |
| Git 用途 | 本地决策记录；历史保留不重写，升级走 `merge/alpha4` 分支，验证通过才 `--no-ff` 回 `main` |
| 构建命令 | `node --import tsx/esm scripts/build.ts --scope artifacts`，期望 8/8 门禁通过 |
| 扩展测试 | `node node_modules/vitest/vitest.mjs run`（在 `apps/vscode` 下），期望 62 文件 / 547 用例 |
| 台账 | `docs/vscode/divergence-ledger.yml`，官方基线检查覆盖 119 个自研源码路径 |
| 成本清单 | `docs/vscode/UPSTREAM_PATCH_AUDIT.md`（由 `.tmp/gen-cost-audit.mjs` 生成，改台账后重跑） |
| 逐轮记录 | `docs/vscode/READINESS_HANDOFF.md`（每轮必须追加） |

## alpha.4 已知变更（先把这些读一遍）

**破坏性，最可能影响我们**

- `dsh-session` 拆分：`SessionStore` / `SessionData`，弃用 `Session.create` 等接口，自定义扩展要按升级指南适配
- Cordis 事件分发：`ctx.emit()` 现在执行全部监听器，同步错误聚合成 `AggregateError`；异步拒绝记入各自监听器日志
- HMR 只从已求值模块读取插件
- 模型目录与默认模型初始化接口调整；pi-ai 升级 1.8.0
- 工具定义新增可选 `environment` 声明
- 目录选择器改为可复用插槽（`directory.browser` 等），自定义组合要适配

**新能力（与我们相关）**

- 实验性 Environment 插件：通过 SSH 在远端主机按沙箱策略执行工具
- 实验性会话续跑插件：重启后恢复被中断的会话
- Computer Use 原生辅助程序随产物打包、体积优化
- 会话日志不再随请求发往未明确允许的第三方网关

**性能**：启动、会话加载、插件页加载、界面交互均有优化；弱网重连、`$` 误排公式等问题被修复。

## 要做的事（按顺序）

### 第 1 步：准备

1. 先 `git status --short`：工作树里当前有 44 个未提交改动，先确认归属；确认前不要顺手 commit 或 checkout 掉。
2. 建分支：`git branch backup/pre-alpha4`，再 `git checkout -b merge/alpha4`。工作树里的改动会跟着带到新分支。
3. 通过上游仓库核实发布标签、默认分支和提交哈希，使用官方 Git 提交预演。Git 对象下载失败时，可用发布源码包先检查内容，文件模式和正式合并关系仍要使用官方 Git 对象核验。

### 第 2 步：预演（不合并）

1. 在 `merge/alpha4` 上试合并，或先用 `merge-dryrun.mjs` 只出冲突清单：`git merge --no-commit --no-ff <已核实的官方提交>`，列出冲突文件。
2. 把冲突文件按 `UPSTREAM_PATCH_AUDIT.md` 的成本分类标注：高（打进上游文件的）优先，逐个读。
3. 输出一份"冲突 → 处置方式（跟上游改我们 / 在上游加最小增量）"的清单，写进交接记录再动手。

### 第 3 步：合并与解决

在 `merge/alpha4` 上逐个处理，每处理完一处单独提交；顺序建议：

1. **生成物**（catalog、slot catalog）→ 重新生成，不手改
2. **重命名与路径迁移**（上游改名的包、移动的文件）→ 跟随上游
3. **`dsh-session` 拆分相关**→ 先读升级指南，再改我们的调用点
4. **Cordis 事件分发**→ 检查我们插件里 `ctx.emit` 的错误处理
5. **模型页 / 插件管理器**（我们改动最重的两处）→ 把我们的能力重新套到上游新结构上，**不要**把新结构改回旧样子
6. **载体相关**（`apps/vscode`）→ 跟随上游接口

### 第 4 步：验证

1. `tsc -b apps/vscode/tsconfig.json`
2. `node --import tsx/esm scripts/build.ts --scope artifacts` → 8/8
3. `apps/vscode` 下 `vitest run` → 全绿
4. GUI 套件：`pnpm run test:gui`（若时间允许）
5. 四个宿主冒烟：offline-bundle、shared-plugin、shared-host-crash、composition
6. 打一个 VSIX，记录大小与 SHA-256

### 第 5 步：记录（缺一不可）

1. `docs/vscode/READINESS_HANDOFF.md`：本轮做了什么、验证了什么、还有什么没验证
2. `docs/vscode/divergence-ledger.yml`：路径与分类同步（新增/删除补丁都要改）
3. 重跑 `node .tmp/gen-cost-audit.mjs` 生成 `UPSTREAM_PATCH_AUDIT.md`
4. `docs/vscode/next-steps.yml`：更新状态

## 高风险文件清单（合并时优先读）

| 区域 | 文件 | 为什么 |
|---|---|---|
| 模型页 | `packages/client/ui-settings-models/src/client/ProviderEditor.tsx`、`ModelListEditor.tsx`、`ModelsSection.tsx` | 我们加了"部署拥有端点、只读、容量提示"，上游每次都在改这里 |
| 插件管理器 | `packages/boot/plugin-manager/src/*.ts`（6 个） | 本地离线包、重启待生效；上游拆了方法签名 |
| 插件页 | `packages/client/ui-plugin-manager/src/client/*.tsx` | 列表与详情呈现，我们改过多轮 |
| 会话与消息 | `packages/client/ui-chat/src/client/**` | 传输钩子、Markdown 外观、侧栏 |
| 沙箱与 shell | `packages/shell/pwsh-sandbox`、`packages/sandbox/sandbox-local` | Windows 诊断相关改动 |
| 载体 | `apps/vscode/src/view/chat-view.ts` | 字体与样式注入点，载体自有 |

## 已知陷阱

1. **`apply_patch` 默认值**：上游 `tool-fs` 默认同时挂 `edit` 与 `apply_patch`；我们的预设把 `applyPatch` 设为 `false`，只保留 `edit`。合并后确认这一行还在——上游再改默认值时不要悄悄多出一个编辑工具。
2. **外观已迁到载体**：字体与 `code/kbd` 配色现在由 `apps/vscode/src/view/chat-view.ts` 注入，`packages/client/ui-theme` 应保持上游原样。不要把它们改回主题包。
3. **主题跟随工作台**是打进 `ui-theme/src/client/index.ts` 的补丁（上游 `system` 偏好在 `buildSnapshot` 内解析，插件拿不到决策点）。合并时保留它，并确认上游没有新增同类钩子——如果有，改成用上游的。
4. **增量更新的发布端**：`release-manifest.mjs` 与 `publish-update.mjs` 是一条链，改一个要同步另一个；发布时 sidecar 清单必须与 feed 的版本/摘要/大小一致。
5. **测试超时**：`ui-theme` 里两个扫描全库的用例在 24 worker 并发下会超时，单跑通过——这是本机负载问题，不是回归。
6. **构建前置**：按锁文件安装依赖并保留依赖验证。Windows Computer Use 辅助程序打包使用已安装的 .NET SDK 和上游锁定的目标框架。

## 交付标准

- 上游 alpha.4 已合并，`main` 上构建 8/8、扩展测试全绿
- 台账与成本清单与代码一致
- 一个可安装的 VSIX，记录大小与 SHA-256
- `merge/alpha4` 通过后 `git merge --no-ff` 回并 `main`，`main` 始终可构建
- `READINESS_HANDOFF.md` 有一节完整记录：改了什么、为什么这么选、验证了什么、还有什么没验证
