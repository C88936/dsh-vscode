# 三方 diff：最新上游 / 本地源码 / 自研改动

2026-12-02 生成。三棵树都在本地对象库中，命令见文末。

## 坐标与口径

| 对象 | 提交 | 文件数 |
|---|---|---|
| 最新上游 | `841f76d3c5`，tag `dsh-v0.2.3-alpha.3`（2026-11-28） | 24,539 |
| 本地基线 | `up-0.2.3` = `4b399c39a6`（0.2.3-alpha.2） | 22,949 |
| 本地源码 HEAD | `e9ecb039de`，2026-12-01 | 23,340 |

统计排除 `.tooling/`、`pnpm-lock.yaml`、`dist/`、`apps/vscode/runtime/`；文件行数取 `git diff --stat` 的文本行，二进制不计。

## 一、两两差异

| 对比 | 文件 | 增 | 删 |
|---|---|---|---|
| α2 → α3（上游这一版自己的增量） | 6,056 | +247,183 | −31,564 |
| α2 → HEAD（自研增量） | 555 | +65,519 | −542 |
| α3 → HEAD（本地与最新版的当前差距） | 6,455 | +96,851 | −247,493 |

结论：本地源码落后上游整整一个大版本。α3 不是补丁版，是 6,056 个文件的版本跨度。

## 二、逐路径三方分类

| 分类 | 路径数 | 含义 |
|---|---|---|
| `identical` | 18,506 | 与 α3 逐字节一致（占上游 75.4%） |
| `behind` | 3,950 | 上游改了，本地仍是 α2 内容 |
| `upstreamAdded` | 1,913 | α3 新增，本地没有 |
| `upstreamDeleted` | 323 | α3 已删除，本地仍在 |
| `forkAdded` | 358 | 自研新增路径 |
| `ourEdit` | 63 | 只有自研改过，上游未动 |
| `conflict` | 99 | 两边都改过，合并时逐个处理（`pnpm-lock.yaml` 另算，重新生成即可） |
| `forkDeleted` | 7 | 自研删除、上游仍在 |

落后最多的目录：`packages/client` 1,196、`packages/experimental` 623、`.agents/notes` 178、`snapshots/session` 156。 上游新增最多的目录：`packages/experimental` 672、`packages/client` 279、`vendor/im` 261、`.agents/notes` 129、`docs/upgrade-guide` 90。

上表按 HEAD 统计。工作区另有 26 个未提交文件（+888/−70，skill policy 与受管扩展相关），按工作区再算一次：`identical` 18,498、`behind` 3,947、`conflict` 102、`ourEdit` 71、`forkAdded` 360，其余不变。

## 三、上游 α3 新增与改动

新增 25 个包：

`client/ui-responsive`、`core/tool-registry-native`、`core/tool-registry-ptc`、`document/tool-document`、`experimental/client-ui-connectors`、`experimental/client-ui-office-frame-forwarding`、`experimental/client-ui-read-aloud`、`experimental/client-ui-sidechat`、`experimental/environment`、`experimental/environment-local`、`experimental/environment-ssh`、`experimental/environment-ssh-config`、`experimental/frame-forwarding`、`experimental/im`、`experimental/im-bundle`、`experimental/im-session-commands`、`experimental/llm-mock`、`experimental/office-frame-forwarding-bundle`、`experimental/read-aloud`、`experimental/read-aloud-bundle`、`experimental/sandbox-policy-git`、`experimental/speech-to-text-deepseek`、`experimental/text-to-speech`、`experimental/text-to-speech-deepseek`、`shared-texture/shared-texture`；另新增 `vendor/im`（243 个文件）。

上游改名与重构：

- `packages/core/tool-executor-native`、`tool-executor-ptc` → `tool-registry-native`、`tool-registry-ptc`。
- `packages/document/tool-office` → `tool-document`。
- `packages/client/ui-primitives/src/*` → `src/client/*`（旧路径全部删除）。
- α3 共删除 323 个本地仍存在的文件：`packages/client` 190、`packages/core` 46、`apps/desktop` 42、`packages/document` 20。

## 四、自研增量（α2 → HEAD）

| 区域 | 文件 | 增 | 删 |
|---|---|---|---|
| `apps/vscode` | 193 | +35,791 | 0 |
| `docs/vscode` | 62 | +11,918 | 0 |
| `packages/**` | 248 | +17,187 | −486 |
| `snapshots/**` | 12 | +24 | −18 |
| `apps/web/tests` | 5 | +53 | −22 |
| `scripts/**` | 6 | +23 | 0 |

自研独有的包（上游没有）：`tool-fs-encoded-source`、`guard/shell-guard`、`ui-settings-plugins`、`ui-settings-plugin-inventory`、`tool-executor-native`、`tool-executor-ptc`、`tool-office`。后五个是上游删改过的旧物，前两个是真正的产品能力。

`ourEdit` 63 个路径的分布：`packages/client` 31、`packages/boot` 9、`packages/subprocess` 6、`apps/web` 5、`packages/mcp` 3、`apps/cli` 3、`packages/deliverables` 3，其余 3 个是 `snapshots/web`、`packages/sandbox`、`packages/shell`。

## 五、冲突面 99 个文件

| 区域 | 数量 |
|---|---|
| `packages/client` | 72 |
| `packages/boot` | 6 |
| `packages/bundle` | 2 |
| `docs/subsystems` | 2 |
| `packages/mcp` | 2 |
| 其余（构建、生成物、配置） | 15 |

其余 15 个里，生成物、配置与文档占 12 个（`docs/config-catalog*`、`scripts/gen-tool-catalog.ts`、`tsconfig.*.json`、`.gitignore`、`AGENTS.md`、`pnpm-workspace.yaml`、`python/sdk-runtime/package.json`、`scripts/verify-package-readme-model-experience.ts`、`packages/extensions/cordis-client-runner/src/client/slot-catalog.ts`），取并集或重新生成即可；真正的源码冲突只有 3 个：`packages/deliverables/workspace-changes/src/index.ts`、`packages/experimental/liveshare/src/endpoint-classification.ts` 和一份 Skill 文档。源码冲突的大头集中在 `plugin-manager`（6）、`ui-chat`（7）、`ui-settings-models`（11）、`ui-theme`（9）、`ui-layout`（6）、`ui-primitives`（5）、`ui-deliverables`（4）、`client/modules` 与载体（4）。

## 六、升级顺序

1. 先吃上游删除与改名：323 个删除、25 个新包、3 处目录/包改名。
2. 把 `ui-primitives` 的 8 个自研改动搬到 `src/client/*` 新路径，再接受上游内容。

   alpha.3 把 `packages/client/ui-primitives/src/*` 整体移到 `src/client/*`，下列自研文件仍在旧路径，合并后必须重放，否则随旧路径一起消失：

   | 现在 | alpha.3 路径 | 内容 |
   |---|---|---|
   | `src/Menu.tsx` | `src/client/Menu.tsx` | 按 `body[data-dsh-vscode]` 走测量定位 |
   | `src/Menu.module.css` | `src/client/Menu.module.css` | 测量定位的样式 |
   | `src/InlineEditor.module.css` | `src/client/InlineEditor.module.css` | webview 下的编辑器样式 |
   | `src/index.ts` | `src/client/index.ts` | 新增 `SplitAddButton`、`SearchField` 导出 |
   | `src/markdown/MarkdownText.tsx`、`.module.css` | `src/client/markdown/…` | 段落间距与行内代码墨色 |
   | `src/markdown/render.tsx` | `src/client/markdown/render.tsx` | 载体同源媒体白名单 |
   | 新增 `src/measure-menu-position.ts` | `src/client/measure-menu-position.ts` | 测量定位实现 |
   | 新增 `src/SplitAddButton.tsx`、`.module.css` | `src/client/…` | 受管 MCP 页签的分裂按钮 |
3. 按预演结果处理未合并路径，优先 `plugin-manager`、`app-boot`、`client/modules`、`ui-chat`。
4. 对 45 个恢复的 `ui-settings-*` 文件做去留决定：要么搬进 `apps/vscode`，要么随上游一起删除。
5. 重新生成 `presets.patch.yml`、工具目录、快照与 e2e 断言。
6. 编码读取包：alpha.3 改了 `packages/fs/tool-fs/src/read.ts` 与 `packages/fs/tool-fs-search/src/grep.ts`，要把这两处变更移植到 `tool-fs-encoded-source` 对应的副本（`read.ts`、`read-render.ts`、`grep.ts`），否则内网读文件的行为落后一版。

### 合并预演（read-tree 上限 + 真实合并）

两层预演，都不需要网络、不改工作区：

- **上限**：`rehearse:merge` 用 `git read-tree -m` 三方合成。它不做重命名检测，任何双方都改过的文件都记为未合并，所以数字偏大——工作区口径 115 个路径、45 个源码冲突，只能当上限看。
- **真实**：`merge-dryrun` 在临时 worktree 里对快照执行真正的 `git merge`（含重命名检测），合并后中止。结果是 **23 个冲突路径**：21 个双方修改、1 个我方删/上游改（`PluginsSettingsLink.tsx`）、1 个我方改/上游删（`tool-cordis/tests/host.spec.ts`）。其中源码冲突 **9 个**（8 个手写 + 1 个生成的 `slot-catalog.ts`）。

两者差这么大，是因为真实合并会把互不相交的改动自动合上；read-tree 把"双方都改"一律当冲突。合并计划以真实结果为准，见 [MERGE_PLAN.md](MERGE_PLAN.md)。

一个真实的改名发现：alpha.3 把 `tool-cordis/src/providers.ts` 移到 `cordis-host-runner/src/inspect-providers.ts`。未提交的「未知 Service 列出可用 key」提示改在旧路径上，真实合并把它显示为新路径的 UU 冲突——所以要移植到 `inspect-providers.ts`，而不是留在一份已删除的文件里。

## 附：99 个冲突文件（`pnpm-lock.yaml` 除外，重新生成即可）

```text
.gitignore
AGENTS.md
docs/config-catalog.md
docs/config-catalog.zh.md
docs/subsystems/client-modules.md
docs/subsystems/client-modules.zh.md
packages/boot/app-boot/src/index.ts
packages/boot/config-editor/src/index.ts
packages/boot/plugin-manager/src/index.ts
packages/boot/plugin-manager/src/types.ts
packages/boot/plugin-manager/tests/manager.spec.ts
packages/boot/plugin-manager/tests/tools.spec.ts
packages/bundle/web-app/cordis.patch.yml
packages/bundle/web-app/package.json
packages/client/modules/README.md
packages/client/modules/README.zh.md
packages/client/modules/src/index.ts
packages/client/ui-agent-preset/src/client/index.ts
packages/client/ui-chat/README.i18n.yaml
packages/client/ui-chat/README.md
packages/client/ui-chat/README.zh.md
packages/client/ui-chat/src/client/apply.ts
packages/client/ui-chat/src/client/chat/AssistantMarkdown.module.css
packages/client/ui-chat/src/client/chat/AssistantMarkdown.tsx
packages/client/ui-chat/tests/apply-inject.client.spec.tsx
packages/client/ui-conversation/src/client/skeleton/ConversationRoot.module.css
packages/client/ui-conversation/src/client/skeleton/ConversationWidthControls.tsx
packages/client/ui-deliverables/src/client/ChangedFiles.tsx
packages/client/ui-deliverables/src/client/Deliverables.tsx
packages/client/ui-deliverables/src/client/index.ts
packages/client/ui-deliverables/tests/deliverables.client.spec.tsx
packages/client/ui-layout/README.i18n.yaml
packages/client/ui-layout/README.md
packages/client/ui-layout/README.zh.md
packages/client/ui-layout/src/client/AppFrame.module.css
packages/client/ui-layout/tests/app-frame.client.spec.tsx
packages/client/ui-layout/tests/apply.client.spec.ts
packages/client/ui-plugin-manager/README.md
packages/client/ui-plugin-manager/README.zh.md
packages/client/ui-plugin-manager/src/client/PluginManagerPage.module.css
packages/client/ui-plugin-manager/src/client/index.ts
packages/client/ui-plugin-manager/src/client/locales.ts
packages/client/ui-plugin-manager/tests/browser-plugin.client.spec.tsx
packages/client/ui-primitives/README.i18n.yaml
packages/client/ui-primitives/README.md
packages/client/ui-primitives/README.zh.md
packages/client/ui-primitives/tests/markdown-path-images.client.spec.tsx
packages/client/ui-primitives/tests/menu-anchor-width.client.spec.tsx
packages/client/ui-settings-account/tests/account.client.spec.tsx
packages/client/ui-settings-account/tests/onboarding.client.spec.tsx
packages/client/ui-settings-account/tests/quota-notice-hold.client.spec.tsx
packages/client/ui-settings-general/src/client/CurrentVersionRow.tsx
packages/client/ui-settings-models/README.i18n.yaml
packages/client/ui-settings-models/README.md
packages/client/ui-settings-models/README.zh.md
packages/client/ui-settings-models/src/client/ModelListEditor.tsx
packages/client/ui-settings-models/src/client/ModelsSection.module.css
packages/client/ui-settings-models/src/client/ModelsSection.tsx
packages/client/ui-settings-models/src/client/ProviderEditor.tsx
packages/client/ui-settings-models/src/client/locales.ts
packages/client/ui-settings-models/tests/components.client.spec.tsx
packages/client/ui-settings-models/tests/provider-form.client.spec.tsx
packages/client/ui-settings/src/client/contract/slots.ts
packages/client/ui-sidebar-right/package.json
packages/client/ui-sidebar-right/src/client/index.ts
packages/client/ui-sidebar-terminal/tests/apply.client.spec.ts
packages/client/ui-sidebar/src/client/SidebarRoot.module.css
packages/client/ui-sidebar/src/client/SidebarRoot.tsx
packages/client/ui-sidebar/tests/sidebar-styles.client.spec.ts
packages/client/ui-theme/README.i18n.yaml
packages/client/ui-theme/README.md
packages/client/ui-theme/README.zh.md
packages/client/ui-theme/src/client/FontSettingsGroup.module.css
packages/client/ui-theme/src/client/FontSettingsGroup.tsx
packages/client/ui-theme/src/client/index.ts
packages/client/ui-theme/tests/apply.client.spec.ts
packages/client/ui-theme/tests/font-family-row.client.spec.tsx
packages/client/ui-theme/tests/font-settings-group.client.spec.tsx
packages/client/ui-theme/tests/font-size-row.client.spec.tsx
packages/client/ui-workspace/README.i18n.yaml
packages/client/ui-workspace/README.md
packages/client/ui-workspace/README.zh.md
packages/client/ui-workspace/src/client/navigation.ts
packages/client/ui-workspace/src/client/rows/Rows.module.css
packages/client/ui-workspace/tests/workspaces-service.client.spec.ts
packages/client/web/src/base.css
packages/deliverables/workspace-changes/src/index.ts
packages/experimental/liveshare/src/endpoint-classification.ts
packages/extensions/cordis-client-runner/src/client/slot-catalog.ts
packages/mcp/mcp-client/README.md
packages/mcp/mcp-client/README.zh.md
packages/preset/agent-preset/skills/dsh-doc/references/packages.md
pnpm-workspace.yaml
python/sdk-runtime/package.json
scripts/gen-tool-catalog.ts
scripts/verify-package-readme-model-experience.ts
tsconfig.base.json
tsconfig.client.json
tsconfig.host.json
```

## 生成方式

```sh
# 上游树：把 tarball 目录写进本地对象库，得到 tree 8ecce9d2
GIT_INDEX_FILE=<tmp> git --work-tree=C:/work/deepseek-harness-0.2.3-alpha.3 add -A
tree=$(GIT_INDEX_FILE=<tmp> git write-tree)

git diff --stat up-0.2.3 $tree   # 上游增量
git diff --stat up-0.2.3 HEAD    # 自研增量
git diff --stat $tree HEAD       # 当前差距
```

逐路径分类读取三棵树的 `git ls-tree -r` blob id，见 `.tmp/threeway.mjs`；原始清单在 `.artifacts/upstream-alpha3-vs-fork.name-status.txt`。
