# 上游修复选择性回移（2026-11-19）

## 摘要

本文记录任务二（在当前扩展 0.1.0 / DSH 0.2.2-alpha.2 基线上选择性回移上游修复）的候选、前提复现、最小移植与实测结果。

本次交付 4 项修复，全部落在 `packages/**`，不新增依赖、不改公开接口、不改会话语义或格式、不升版本；每项都补充了修复前失败、修复后通过的回归用例。

上一轮已移植的上游提交 9005026ea6（pnpm 失败且无输出时的错误诊断）保持原样，本次没有重复应用。

## 回移清单

| 上游提交 | 用户可见症状 | 本地改动 | 已运行测试 | 剩余风险 |
|---|---|---|---|---|
| d1711894c8 `fix(llm): classify pi-ai failures by the leading HTTP status` | 公司网关返回 500、响应体里引用上游 401 时，聊天把失败报成“API key 无效”（AUTH），重试策略据此放弃重试 | [stream.ts](../../packages/llm/llm-pi-ai/src/stream.ts) 增加 `LEADING_HTTP_STATUS`：消息以 4xx/5xx 状态开头时，状态类规则只读该状态；其他写法仍扫描整段文本 | `packages/llm/llm-pi-ai/tests/convert.spec.ts` 88/88 通过（新增 5 个用例，修复前 3 个失败） | 仅改错误文本分类；状态只在消息开头生效，`HTTP 500: …` 这类写法仍按整段文本判定（行为不变） |
| d456f6c58b `fix(theme): preserve boot preference during client initialization` | 保存暗色主题的用户在首帧到 Host 设置到达之间会闪一次默认 `system` 调色板；启动页本身已是暗色，接管后反而变亮 | [client/index.ts](../../packages/client/ui-theme/src/client/index.ts) 构造时用 `bootstrapPreference()` 读取 boot 脚本写在 `documentElement` 的 `data-ds-theme-source`；[README.md](../../packages/client/ui-theme/README.md) 与 [README.zh.md](../../packages/client/ui-theme/README.zh.md) 的插件前调色板段落同步改为“从已保存的主题偏好、字号与字体开始”，并重录 [README.i18n.yaml](../../packages/client/ui-theme/README.i18n.yaml) | `packages/client/ui-theme/tests/theme.client.spec.ts` 31/31 通过（新增 4 个用例，修复前 2 个失败） | 依赖 Host 组合注入 boot 脚本；无注入的 Node 客户端与无脚本挂载仍回落默认值（沿用既有分支） |
| 7d2d22aaf9 `fix(ui-primitives): look up file types in Maps so prototype keys miss` | 文件列表里出现名为 `constructor`、`__proto__`、`toString` 的文件（或这种扩展名）时，`FileTypeIcon` 取到 `Object.prototype` 成员并抛 `unreachable traditional file type`，导致整个文件列表视图崩溃 | [FileTypeIcon.tsx](../../packages/client/ui-primitives/src/client/FileTypeIcon.tsx) 与 [code-file-types.ts](../../packages/client/ui-primitives/src/client/code-file-types.ts) 的 3 张名称/扩展名表改为 `Map`，未命中时回落到 `other` / `null` | `packages/client/ui-primitives/tests/file-type-icon.client.spec.tsx` 与 `code-file-icon.client.spec.tsx` 205/205 通过（新增 32 个用例，修复前 14 个失败） | 只影响分类查找；这类名字现在显示通用文件图标而不是抛错，公开导出与签名不变 |
| 652dc65597 `fix(plugins): report invalid listedByDefault as a metadata diagnostic` | 第三方组合包把 `dsh.bundle.listedByDefault` 写成非布尔值（如字符串）时，插件页把该组合包显示成异常、`rows` 为空，看起来像没有在运行，实际启动器忽略该字段、组合包照常加载 | [index.ts](../../packages/boot/plugin-manager/src/index.ts) 的 `listBundles` 把非法声明写入 `meta.error`（与已有元信息诊断合并），不再抛出；`enabled` 与行仍照常列出 | `packages/boot/plugin-manager/tests/manager.spec.ts` 192/192 通过（改写该用例并新增图标诊断合并断言；修复前该用例失败，收到 `rows: []`） | 未移植 5f46aecffd 的客户端“未运行”标签（缺失的客户端半部），被跳过层的组合包仍显示通用异常标签；`plugin_manager` 工具按原设计丢弃 `meta`，因此模型侧不再看到该诊断 |

## 前提复现与本地改动

README 只在行为契约受影响时更新：ui-theme 的“插件前调色板”段落按新的首帧行为同步中英文并重录 [README.i18n.yaml](../../packages/client/ui-theme/README.i18n.yaml)；plugin-manager 的 README 在本地已写明“非布尔声明返回元数据诊断”，代码此前与文档不一致，本次让代码对齐文档，故不改 README；llm-pi-ai 与 ui-primitives 的 README 未描述该错误分类与查找表细节，保持不动。

### 1. provider 错误分类（d1711894c8）

在当前源码里，`classifyPiAiError` 先对整段文本匹配 `401|403`，再匹配 5xx；pi-ai 的 SDK 提供方把 HTTP 失败渲染为 `<status> <body>`，所以网关 500 响应体里的上游 401 会先命中 AUTH。用户看到的是“API key 无效”，而实际是服务端错误，重试策略也因此不再重试。

修复前运行 `pnpm exec vitest run packages/llm/llm-pi-ai/tests/convert.spec.ts -t "leading response status"`：`3 failed | 2 passed | 83 skipped (88)`，其中 `500 {…401…}` 得到 AUTH、`404 {"upstream status 403"}` 得到 AUTH。

修复后同一 spec 全量运行 `88 passed (88)`。

### 2. boot 主题偏好（d456f6c58b）

`ThemeRuntime` 构造时固定 `this.preference = DEFAULT_PREFERENCE`（`system`），而 Host 的 boot 脚本已经把持久偏好写进 `document.documentElement.dataset.dsThemeSource`。首帧与设置到达之间的窗口里，UI 先按默认偏好渲染，暗色用户会看到一次亮色闪烁。

修复前运行 `pnpm exec vitest run packages/client/ui-theme/tests/theme.client.spec.ts -t "boot preference"`：`2 failed | 2 passed | 27 skipped (31)`，`light`/`dark` 两个用例都收到 `'system'`。

修复后全量运行 `31 passed (31)`；`pnpm run verify-translation-pairing packages/client/ui-theme/README.md` 报告 `1 named pair(s) consistent`。

### 3. 文件类型查找（7d2d22aaf9）

`classifyCodeFileType` 和 `classifyFileType` 用普通对象按小写文件名与扩展名索引。名为 `constructor` 或扩展名为 `__proto__` 的路径会取到继承成员，`FileTypeIcon` 的 `assertNever` 随即抛错，任何渲染文件列表的视图都会崩溃。

修复前运行 `pnpm exec vitest run packages/client/ui-primitives/tests/file-type-icon.client.spec.tsx -t "Object.prototype key names"`：`14 failed | 18 passed | 71 skipped (103)`，渲染用例报 `Error: unreachable traditional file type: [object Object]`。

修复后两个相关 spec 全量运行 `205 passed (205)`（`file-type-icon.client.spec.tsx` 103、`code-file-icon.client.spec.tsx` 102）。

### 4. 组合包 default 列表声明（652dc65597）

`listBundles` 遇到非布尔 `dsh.bundle.listedByDefault` 时抛 `new Error(...)`，被外层 `catch` 当作不可读组合包处理：`rows` 被清空、`error` 被写入。启动器并不读取该展示字段，所以组合包其实在运行，插件页却显示为异常。

修复前运行 `pnpm exec vitest run packages/boot/plugin-manager/tests/manager.spec.ts -t "projects each bundle's default GUI listing"`：`1 failed | 191 skipped (192)`，实收 `{ enabled: true, rows: [] }`。

修复后同一 spec 全量运行 `192 passed (192)`（使用 `--testTimeout 60000`，原因见“未完成与待验证项”）。

## 已评估但未采用

- 7b051ecee5 `fix(web): keep the boot spinner arc circular`：只有 2 行 CSS（启动页进度弧补 `border-radius: 50%` 与 `corner-shape: round`）。行为正确但无法写行为级回归测试，留到有视觉验收的轮次。
- 5f46aecffd `fix(plugins): mark selected bundles DSH skipped as not running`：客户端状态标签、CSS、多语言字典与 Host 元数据共 13 个文件，属于功能级界面改动；当前客户端没有“未运行”标签，整体移植超出“小范围修复”。
- e5269b3bd6 `fix(plugin-manager): keep the check's diagnostic honest and off the answer`：GitHub 连接检查的收尾修复，需要同步改 `docs/subsystems/boot.md`/`boot.zh.md`（不在本次范围内），并调整 `packageResult` 的字段语义。
- 85c7b7be35 / c2fd342d33（fs 读取 errno 分类）：依赖 4e4b4eb9b6 `feat(fs): classify host errno failures as FsError` 引入的公开错误类型（17 个文件），属于公开接口与新错误码变更，按任务约束排除。
- 681d947cad `fix(agent): prevent late wakes during teardown`：牵动 `snapshots/sdk/**` 与 `session.v4.jsonl`（12 个文件），需要重录 SDK/会话快照，不是可独立移植的小改动。
- 1d4aaa8bf9 `fix(ui-workspace): drop the inert New Session button from the Ungrouped header`：要从 `WorkspaceBrowserProps` 移除 `useRemoteAccess`（客户端组件接口变更），并重排访问 Hook，超出“不改公开接口”。
- e51cb3959f、dffda31215、92f6142abd 等 session 系列修复：涉及会话格式 v0/描述符或稀疏追加语义，属于会话格式与持久语义变更，按任务约束排除。
- 9b6e551054 `fix(app-boot): accept DeepSeek endpoints from the home .env only as spelled`：17 个文件，且会改变公司内网端点读取方式，与本地部署适配冲突，风险高于收益。
- 624c3e91a9 `fix(llm-deepseek): expose all-deferred request failures`：改动 13 个文件，涉及提供方请求构造行为，需要真实 API 验证，本轮不动。
- 6e1eebe215 / a11de46bfd / 1f4cfad656 等 subagent 与 agent 收件箱修复：依赖同区间的 activation/lifetime 重构，单独摘取会引入未移植的前置语义。

## 未完成与待验证项

- **安装包内验证**：以上 4 项都只在源码与 vitest 层验证，未在打包后的 VSIX 中实际执行。需要用获准构建的试点包在独立 VS Code 配置里确认：暗色主题首帧、网关 500 的错误文案与重试、插件页对非法 `listedByDefault` 的元信息提示、含 `constructor` 之类文件名的文件列表。
- **重打包摘要**：本次没有重新打包，`apps/vscode/dsh-vscode.vsix` 的 SHA-256 仍是交接记录的 `4f3817a12c5cda5e9de5f8a51f6bd8a452b4540959f420c609ecf48de42e9335`；一旦重打，必须重新记录摘要与实际通过的场景。
- **版本基线未变**：扩展 0.1.0、内置 DSH 0.2.2-alpha.2、`release.json`、`pnpm-lock.yaml` 与各包版本均未改动。
- **类型检查未运行**：仓库级 `typecheck`/`build:check` 在本次被禁止，vitest 只做转译不做类型检查；建议在允许的环境补一次包级或聚合类型检查。
- **组合包 spec 的默认超时**：本机运行整份 `manager.spec.ts` 时，真实 pnpm 用例 `offers approval for a real git-hosted package pnpm refused to prepare` 超过其 5 秒预算（单独加 `--testTimeout 60000` 后 17.05 秒通过）；该用例与本次改动无关，但默认预算在这台 Windows 机器上偏紧。
- **引用校验未运行**：本工作区没有 Git 元数据，无法运行 `verify-repository-references`；本文表格中的上游提交号（如 d1711894c8）在该校验可用时可能被识别为真实提交引用，落地前需确认或改为上游标签引用。

## 已运行命令与结果

| 命令 | 结果 |
|---|---|
| `pnpm exec vitest run packages/llm/llm-pi-ai/tests/convert.spec.ts -t "leading response status"`（修复前） | 3 failed / 2 passed / 83 skipped，exit 1 |
| `pnpm exec vitest run packages/llm/llm-pi-ai/tests/convert.spec.ts`（修复后） | 88 passed (88)，exit 0 |
| `pnpm exec vitest run packages/client/ui-theme/tests/theme.client.spec.ts -t "boot preference"`（修复前） | 2 failed / 2 passed / 27 skipped，exit 1 |
| `pnpm exec vitest run packages/client/ui-theme/tests/theme.client.spec.ts`（修复后） | 31 passed (31)，exit 0 |
| `pnpm exec vitest run packages/client/ui-primitives/tests/file-type-icon.client.spec.tsx -t "Object.prototype key names"`（修复前） | 14 failed / 18 passed / 71 skipped，exit 1 |
| `pnpm exec vitest run packages/client/ui-primitives/tests/code-file-icon.client.spec.tsx packages/client/ui-primitives/tests/file-type-icon.client.spec.tsx`（修复后） | 205 passed (205)，exit 0 |
| `pnpm exec vitest run packages/boot/plugin-manager/tests/manager.spec.ts -t "projects each bundle's default GUI listing"`（修复前） | 1 failed / 191 skipped，exit 1 |
| `pnpm exec vitest run packages/boot/plugin-manager/tests/manager.spec.ts`（修复后，默认超时） | 1 failed / 191 passed，唯一失败为上述真实 pnpm 用例 5 秒超时 |
| `pnpm exec vitest run packages/boot/plugin-manager/tests/manager.spec.ts -t "offers approval for a real git-hosted package pnpm refused to prepare" --testTimeout 60000` | 1 passed（17.05 秒） |
| `pnpm exec vitest run packages/boot/plugin-manager/tests/manager.spec.ts --testTimeout 60000`（修复后） | 192 passed (192)，exit 0 |
| `pnpm exec vitest run packages/llm/llm-pi-ai/tests/convert.spec.ts packages/client/ui-theme/tests/theme.client.spec.ts packages/client/ui-primitives/tests/file-type-icon.client.spec.tsx packages/client/ui-primitives/tests/code-file-icon.client.spec.tsx`（最终合并） | 4 files / 324 passed (324)，exit 0 |
| `pnpm run verify-translation-pairing --write packages/client/ui-theme/README.md` | 写回 1 条记录 |
| `pnpm run verify-translation-pairing packages/client/ui-theme/README.md` | 1 对一致 |

## 本地改动文件

- `packages/llm/llm-pi-ai/src/stream.ts`
- `packages/llm/llm-pi-ai/tests/convert.spec.ts`
- `packages/client/ui-theme/src/client/index.ts`
- `packages/client/ui-theme/tests/theme.client.spec.ts`
- `packages/client/ui-theme/README.md`
- `packages/client/ui-theme/README.zh.md`
- `packages/client/ui-theme/README.i18n.yaml`
- `packages/client/ui-primitives/src/FileTypeIcon.tsx`
- `packages/client/ui-primitives/src/code-file-types.ts`
- `packages/client/ui-primitives/tests/file-type-icon.client.spec.tsx`
- `packages/boot/plugin-manager/src/index.ts`
- `packages/boot/plugin-manager/tests/manager.spec.ts`
- `docs/vscode/UPSTREAM_BACKPORTS_2026_11_19.md`
