# Codex 样式预设设计与交接

面向接手实现和验收的人。第 1–6 节记录字体原型和交接证据，第 7 节记录基于八张附件的样式方案。当前 VSIX 的范围以第 3 节为准。

## 0. 补充：根因已定位（2026-11-30 晚）

Codex 的汉字**不是微软雅黑**，而是 **Noto Sans SC**。用字形匹配验证（把用户提供的 Codex 放大截图与本地字体渲染做归一化相关）：

| 截图 | Noto Sans SC | 微软雅黑 16px | 微软雅黑 14px | 等线 16px |
|---|---|---|---|---|
| 「新建文件夹」 | **0.886** | 0.717 | 0.785 | 0.745 |
| 「字体」 | **0.918** | 0.706 | 0.706 | 0.845 |

这台机器上已安装 `C:\Windows\Fonts\NotoSansSC-VF.ttf`，所以选 Codex 样式即可立刻看到汉字字形变化；未安装的机器回退微软雅黑。

实现方式（在现有 `appearancePreset` 结构上）：`body[data-dsh-codex-style]` 内覆盖 `--dsw-font-family` 与 `--ds-font-family-code`，中文走 `Noto Sans SC`，拉丁仍走系统 UI 栈；同时把 `#root` 放进合成层以获得灰度抗锯齿。

## 1. 用户要什么

在 DSH 的 **设置 → 通用 → 字体预设** 里，提供两个选项：

- **默认**：DSH 现有的字体与渲染（保持不动）
- **Codex 样式**：用户自选后，界面文字（重点是**汉字**）的**呈现样式**变成 Codex 桌面版的样子

约束：

- **不改字号**（用户明确否决过"调大字号"的做法）
- 可以改字体颜色、渲染方式等"样式"，但不能污染其它设置
- 任何顺序、任何次数点击两个选项，结果都必须确定，不能出现中间态或"自定义"标签

## 2. 关键事实（已实测，别再重复验证）

测试机：Windows 11，1920×1080，缩放 125%（AppliedDPI 120），ClearType 开启（FontSmoothing=2），显卡为远程桌面虚拟驱动。

### 2.1 换字体族无效

Codex 桌面版在 Windows 上用的就是系统字体（Segoe UI + 微软雅黑），DSH 默认栈也是同一套。同一段中文、同样 14px、只换字体栈（`Microsoft YaHei` / `Microsoft YaHei UI` / `Segoe UI + Microsoft YaHei UI`），渲染墨量为 634,345 / 634,345 / 626,507，平均笔画 2.86 / 2.86 / 2.85 —— **视觉上完全一致**。

结论：字体预设里换字体列表，在 Windows 上是个空开关。

### 2.2 真正的差异是抗锯齿方式

用户提供的放大截图显示：

- **Codex**：灰度抗锯齿，笔画干净无明显彩边
- **DSH**：ClearType 次像素抗锯齿，笔画边缘有橙/蓝色边

在真实屏幕上抓屏测量（headless 截图永远拿不到次像素）：

| 写法 | 彩边像素数 | 最大 \|R−B\| |
|---|---|---|
| 默认（不改） | 755 | 164 |
| `-webkit-font-smoothing: antialiased` | 755 | 164（**Windows 上 Chromium 忽略**） |
| `transform: translateZ(0)` | 0 | 5 |
| `will-change: transform` | 0 | 5 |
| 元素级 `opacity: .999` | 0 | 5 |
| body 级 `opacity: .999` | 无效 | 无效 |

结论：**让文本进入独立合成层，Chromium 就会关掉次像素、改用灰度**。这是目前唯一可行的"只改样式、不改字号"的手段。

### 2.3 参考产品的其它可测差异

- Codex 侧栏字色最大值约 `#4B4B4B`（更浅），DSH 近黑 `#111`
- Codex 会话行距约 39px，DSH 约 42.5px
- 两者的汉字字形高度：Codex ≈15px，DSH ≈13px（这条属字号差异，**本需求不使用**）

## 3. 当前工作区的实现状态（未提交）

改动集中在 `packages/client/ui-theme`，另有一处 `packages/client/ui-layout`。

| 位置 | 内容 |
|---|---|
| `packages/client/ui-theme/src/theme-settings.ts` | 新增 `CODEX_PRESET_FAMILIES`：text = `-apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei UI", "Microsoft YaHei"`；code/terminal = `"SF Mono", "Cascadia Mono", "Consolas", "Microsoft YaHei UI"` |
| `packages/client/ui-theme/src/client/index.ts` | `ThemeRuntime.setFontFamilies(values)`：一次 `host.mutate` 写三条列表；inject face 暴露同名方法 |
| `packages/client/ui-theme/src/client/FontSettingsGroup.tsx` | 菜单两项（默认 / Codex 样式），都只写字体列表，**不碰字号**；选中态按字体列表判定 |
| `packages/client/ui-theme/src/client/locales.ts` | 8 种语言的 `fontPreset.codex`（如「Codex 样式」）；行名保持「字体预设」 |
| `packages/client/ui-layout/src/client/theme-presenter.ts` | 当 `fontFamilies.text` 等于 Codex 列表时设置 `body[data-dsh-codex-style]`，dispose 时移除 |
| `packages/client/ui-theme/src/styles/base.css` | `body[data-dsh-codex-style] #root { transform: translateZ(0) }`（灰度）；`--dsw-alias-label-primary` 改为 `#1A1C1F`（浅色）/ `#F4F4F5`（深色） |

说明：

- `#root` 是 Web 外壳的挂载点（`apps/web/src/main.ts` 找 `#root`）。菜单、Modal、Toast、Tooltip、HoverCard 都 portal 到 `document.body`，在 `#root` 之外，不受合成层影响。
- 已验证：ui-theme 190 个测试、presenter 10 个测试通过；`tsc -b` 干净；`verify-css-selectors` 只剩两个与本次无关的既有告警。
- 已打出的 VSIX：`apps/vscode/dsh-vscode.vsix`，309,272,154 字节，SHA-256 `245fee66d30dc3ed98470bb35fe14400c999dcefba10dbe72d36d010bbd8a144`，包内含 `字体预设` / `Codex 样式` 文案与灰度规则。

## 4. 尚未验证 / 需要接手人确认的点

1. **开关是否真的被写入**：在 VS Code 里选中「Codex 样式」后，展开「正文字体」栏，应当显示 `-apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei UI", "Microsoft YaHei"`，而不是「默认」。若无变化，说明写入链路有问题（历史记录里 0.1.0 版曾出现 `settings/rejected: profile reload requires the root Include entry`）。
2. **灰度是否在 VS Code Webview 生效**：桌面 Chrome 实测有效，但 Webview 是 iframe 内的 Chromium，`#root` 合成层是否同样关闭 LCD 未验证。用户最后一次反馈「汉字仍没区别」，但其截图里「正文字体」显示「默认」，即当时开关并未开启，需先排除这一点再判断。
3. 若 Webview 中不生效，备选方案（按侵入性排序）：
   - 把合成层从 `#root` 下移到会话滚动容器与侧栏列表容器
   - 对文本容器用 `will-change: transform` 代替 `translateZ(0)`
   - 同时叠加字色（#1A1C1F）与轻微字距，让"Codex 样式"在没有灰度时也有可见差异

## 5. 验收标准

- 选「Codex 样式」：汉字笔画无橙/蓝彩边，观感与用户提供的 Codex 截图一致；「正文字体」栏显示 Codex 的字体列表
- 选「默认」：立即恢复 ClearType 次像素与默认字色
- 反复切换任意次数，结果一致；不出现「自定义」标签；字号始终不变
- 不影响其它设置项与弹层定位

## 6. 工程注意事项

- 检查 `%APPDATA%\Code\User\globalStorage\deepseek-ai.dsh-vscode\profile\cordis.patch.yml` 的 `- id: ui-theme` 条目，可确认 VS Code 字体设置是否已保存。
- 更新双语 README 后运行 `pnpm run verify-translation-pairing --write packages/client/ui-theme/README.md`。
- **不要用 PowerShell 的 `Get-Content`/`Set-Content` 处理含中文的文件**，会破坏 UTF-8（本次已踩坑并回滚）。用编辑工具，或 `.NET` 的 `UTF8Encoding($false)` 读写。
- 该工作区有多个会话并行改动，`git status` 里大量文件与本次无关；本次改动范围见第 3 节。
- 构建与打包流程：`DSH_BUILD_CLIENT_PROFILE=official pnpm run build:artifacts` → `pnpm --filter @deepseek-ai/dsh-vscode run build` → `pnpm --dir apps/vscode run runtime:standalone` → `pnpm --dir apps/vscode run package:release`。注意 `.vsix-staging` 不能两个打包进程同时跑。

## 7. 侧栏与会话正文的样式方案

「默认」和「Codex 样式」仍从「设置 → 通用 → 字体预设」切换。预设覆盖工作区侧栏及会话正文的显示样式。字号、字族、字重、字距和代码字体使用各自的现有设置。保留 DSH 的布局、图标、工作区树、时间标签、状态、菜单和键盘操作。

### 附件证据

- 图 1、2 的大面积侧栏背景分别是 `#FAFAFA`、`#F9FAFB`。普通中文标题的主要实色分别是 `#47484B`、`#0F1115`。图 2 的选中底色是 `#ECEEF0`，图 1 未展示选中行。
- 图 1 的相邻会话标题相隔约 38–39 个图像像素，图 2 约 41–44 个。当前工作区行的 CSS 高度是 `32px`，附件里的距离还包含行间距和缩放，不能直接换算成 CSS 高度。
- 图 3、4 的正文背景均为 `#FFFFFF`，正文主要实色分别为 `#1A1C1F`、`#0F1115`。两段文字内容不同，无法据此定出段落间距或行高。图 5–8 的中文细节可见相同的字色差异和 DSH 彩边。

### 预设参数

以下是渲染前的候选值。浅色取自附件或按 DSH 状态推导，深色沿用同样的层级关系。两套颜色里最弱的正文或元信息组合是浅色时间标签叠在选中行上，对比度为 4.62:1。

| 部位 | 浅色 | 深色 | 应用范围 |
| --- | --- | --- | --- |
| 侧栏背景 | `#FAFAFA` | `#202124` | 工作区列表所在侧栏 |
| 项目名、会话标题 | `#47484B` | `#DDDEE2` | 常态、悬停、选中，语义状态继续用 DSH 状态色 |
| 时间等辅助信息 | `#65676B` | `#B1B3BA` | 普通行与选中行，沿用现有截断和操作位 |
| 悬停底色 | `#F0F0F0` | `#292B30` | 支持悬停的指针设备 |
| 选中底色 | `#E8E8E8` | `#34363B` | 沿用 DSH 行圆角和焦点环 |
| 助手正文与标题 | `#1A1C1F` | `#F0F1F3` | 浅色正文底保持白色，深色沿用 DSH 正文底，代码块与链接使用原有语义样式 |

- **侧栏密度**：桌面指针场景以 30 CSS px 的项目和会话行高试排，触屏沿用 DSH 行高。统一图标和文字的纵向对齐，保留缩进及右侧操作位。窄栏验收长标题、时间和悬停操作是否仍能容纳。
- **会话排版**：先保留正文行高及标题和列表的现有层级。助手正文块间距从 16 CSS px 试调为 14 CSS px，代码块、表格和折叠内容沿用自己的间距。用同一段中文 Markdown 检查段落分界，包含标题、列表和中英文混排。
- **Windows 文本渲染**：在侧栏列和助手 Markdown 根元素应用 `will-change: transform`。开发者工具的临时样式已在实际 VS Code Webview 中消除这两处取样的彩边，重载后原有彩边恢复。用真实屏幕截图复验打包版本的同一内容和坐标，并检查菜单定位、滚动和宽表格。
- **切换与失败**：实现时以独立预设值驱动菜单勾选、颜色、间距和渲染，用一次设置保存提交。保存期间显示当前完整样式，提交成功时一起切换，失败时保留当前样式并报告失败。连续选择按最后一次意图收敛，重启后从已持久化的预设恢复。自定义字体字段继续独立生效，按这些字段推断预设的第 3–5 节原型判据仅用于旧包排查。

### 安装版验收

在 Windows 125% 缩放且启用 ClearType 的 VS Code 中，用同一段中英文正文、同一工作区和同一选中会话采集两套预设画面。检查灰度渲染、同一位置的字号、行距、常态与选中对比、重启恢复、快速反复切换和保存失败，同时复查浅色、深色、窄栏、键盘焦点、菜单和滚动。当前取样来自附件，方案参数尚待安装版验证。
