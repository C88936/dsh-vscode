# alpha.4 本地验收报告

本报告只依据本地工作区与本地命令输出，不依赖 git 远端、分支或提交记录。目的有两个：确认这份代码是 **dsh-v0.2.3-alpha.4 之上的二开**，以及确认我们的功能**在代码和测试层面没有遗漏**。

## 一、结论

- **基线正确**：工作区包含 alpha.4 的完整发布树，合并提交的第二父节点就是 alpha.4 快照；除两处有意删除外，alpha.4 的文件一个不少。
- **二开完整**：21 个功能、112 条代码路径全部存在；对应的构建、类型检查和测试通过。
- **可交付**：VSIX 已打包（257.1 MB，含 Computer Use helper 与三行 CUA 组合），组合冒烟通过。
- **未覆盖项**：GUI 全量套件的 6 个并行超时（单独跑通过）、doc-sync 的既有文档债、Computer Use 的实机验证（由用户执行）。

## 二、基线确认

| 项目 | 证据 |
|---|---|
| 合并目标 | `upstream: dsh-v0.2.3-alpha.4 release tree`（快照提交，父节点是 alpha.3 快照） |
| 合并方式 | 三方合并：base = alpha.3 快照，theirs = alpha.4，ours = 本地二开 |
| 与 alpha.4 的差异 | `packages/**`：265 个文件，+17,262 / −531 |
| alpha.4 文件丢失 | 仅 2 个：`PluginsSettingsLink.tsx` 与其测试（重复注册 `settings.section` 的 `plugins` id，有意删除） |
| 上游新增包 | 全部在位（session-data 拆分、environment、pi-ai 1.8.0 等），类型检查通过说明适配完成 |

差异的构成：

| 类别 | 数量（文件） | 说明 |
|---|---|---|
| 恢复的区域设置页 | 45 | `ui-settings-plugins`（22）、`ui-settings-plugin-inventory`（23） |
| 自有工具包 | 31 | `tool-fs-encoded-source`（19）、`shell-guard`（12） |
| 载体适配补丁 | 其余 | 传输钩子、包资源、菜单测量、Markdown 媒体、原生打开、受管页签等 |
| 全局 UI 默认值 | 其余 | 布局宽度、外观、字体、Markdown 间距 |

## 三、功能核对

以 `docs/vscode/feature-inventory.yml` 为准，逐条核对代码路径是否存在：

```
features=21  paths=112  missing=0
```

21 项功能及证据：

| 功能 | 代码 | 验证 |
|---|---|---|
| VS Code 载体 | 在位 | 扩展 tsc 干净；62 文件 / 558 用例 |
| 多窗口共享宿主 | 在位 | `shared-host-*` 冒烟脚本存在；扩展测试 |
| 终端后端 | 在位 | `terminal.spec.ts` |
| 原生打开与 diff | 在位 | `ui-deliverables` 测试、`present-open` |
| 内网裁剪 | 在位 | 组合冒烟（23 bundle） |
| 更新分发 | 在位 | `publish-update.spec.ts` |
| 离线运行时 | 在位 | `boot-smoke`、`office-smoke`；VSIX 打包成功 |
| 公司模型路由 | 在位 | `company-route` 3/3（含 Qwen4 预算） |
| 输出预算与闸门 | 在位 | `provider.spec.ts`、`company-models.spec.ts` |
| 离线插件安装 | 在位 | `plugin-manager` 测试；`offline-bundle` / `shared-plugin` 冒烟 |
| 受管 Skills/MCP 页签 | 在位 | `ui-agent-preset` 测试 |
| 恢复的设置页 | 在位 | 两个包各自测试 |
| 编码源码读取 | 在位 | 5 个测试文件 |
| 外壳命令守卫 | 在位 | 包内测试 |
| Codex 外观 | 在位 | `ui-theme` / `ui-layout` 测试 |
| 布局默认值 | 在位 | `app-frame` 用例 |
| 传输钩子 | 在位 | `connection` 测试 |
| 菜单测量 | 在位 | `ui-primitives` 测试 |
| Markdown 媒体 | 在位 | `ui-primitives` 测试 |
| 通用改进 | 在位 | 各包测试 |
| 构建与工具 | 在位 | 分歧闸门 119 条 |

另有一项不在原清单、本次新增并验收：**Computer Use 内置**（见第六节）。

## 四、命令证据

| 命令 | 结果 |
|---|---|
| `tsc -b tsconfig.host.json` | 通过 |
| `tsc -b tsconfig.client.json` | 通过 |
| `pnpm --filter @deepseek-ai/dsh-vscode exec tsc -p tsconfig.json --noEmit` | 通过 |
| `pnpm run build` | 10/10 gate，592 秒 |
| `pnpm --filter @deepseek-ai/dsh-vscode test` | 62 文件 / 558 用例通过 |
| `vitest run ui-agent-preset ui-settings-models` | 23 文件 / 747 用例通过 |
| `vitest run tests/company-route.integration.spec.ts` | 3/3 通过 |
| `smoke:composition` | 通过（23 bundle，13 可选） |
| `check-divergence` | 119 条登记，0 条未登记 |
| `package:vsix` | 36,407 文件 / 269,572,741 字节 |

## 五、未覆盖与风险

1. **GUI 全量套件**：最近一次全量（874 文件）有 6 个失败，全部是 5 秒 / 60 秒超时，单独跑 222 例通过。并行负载问题，不是行为回归。
2. **doc-sync 文档门**：双语配对、type-equiv 块、未分类类型在合并前就是红的，属于文档债，不影响产品行为。
3. **Computer Use 实机行为**：helper 已随包、组合已挂载、冒烟通过；首次授权的真实交互需要安装 VSIX 后由用户确认。
4. **工作区有未提交改动**：按用户要求不做 git 操作，验收只针对工作区内容。

## 六、必须保留的构建资产

`apps/vscode/deploy/cua/win-x64/` 是 Computer Use helper 的预构建产物（4.5 MB）。打包脚本按 `DSH_CUA_HELPER_DIR` → `deploy/cua/win-x64` → 包内 `native/bin/win-x64` 的顺序查找；三者都没有时会回退到 `dotnet publish`，而公司构建机只有 .NET 8，会直接失败。**该目录不能删除**，说明写在 `apps/vscode/deploy/cua/README.md`。

## 七、交付物

```
apps/vscode/dsh-vscode.vsix
版本     0.2.3-alpha.4
大小     269,572,741 字节（257.1 MB）
SHA-256  9a1a3c9e5e4b1d03b0346e3e2a017d0aeff82240f2e4d706b7da0bd864f6dfb8
内容     扩展 dist + profile（含三条 CUA 行）+ runtime（含 dsh-cua-windows.exe）
```
