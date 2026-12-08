# 内网版本通知与升级

本页说明 DSH for VS Code 内网更新的清单格式、发布顺序、信任模型、首次上线、回滚和验收清单，对应 [实施交接](IMPLEMENTATION_HANDOFF_2026_11_19.md#intranet-update) 的任务一。安装、部署和会话存储的其余内容见 [部署说明](DEPLOY.md)。

## 组成

公司版预置 Windows 发布共享目录，并在扩展激活时及之后每 60 分钟检查一次。自动检查遇到共享盘无权限、不可达或清单缺失时只写入 DSH 输出通道。用户可以继续使用当前版本。

| 入口 | 作用 |
| --- | --- |
| `dsh.update.feedUrl` | 公司版默认指向发布共享目录。也可配置清单的 HTTPS 地址、以 `/` 结尾的 HTTPS 目录地址，或其他 Windows UNC 共享目录。使用目录时读取 `release-feed.json`。为空时功能关闭 |
| `dsh.update.checkIntervalMinutes` | 自动检查间隔，默认 60 分钟。`0` 表示只保留手动检查 |
| `DSH: Check for Updates` | 手动检查并显示版本、说明和来源，可在提示中直接安装 |
| `DSH: Install Update` | 下载并安装已发现的版本；已验证的文件会被复用 |
| `apps/vscode/scripts/publish-update.mjs` | 发布人员生成或核对清单，不上传、不带凭据 |

两个设置都是**应用级（`scope: application`）**，由用户设置或部署配置写入。用户配置了更新源和大于 `0` 的间隔后，扩展在激活时检查一次，然后按间隔请求清单。发现适用版本后，VS Code 左下角显示「DSH {版本} 可更新」。点击查看发布说明并选择「安装并重载」或「稍后」。选「稍后」不会下载 VSIX，状态栏入口仍可再次打开。修改检查间隔后重载 VS Code 窗口以应用新间隔。

安装与重载之间还有一次**旧进程交接**。共享 DSH 进程是从旧扩展目录启动的独立进程，VS Code 安装新版本后会移除旧目录；如果不先停掉它，重载后的窗口会继续连到这个进程，聊天页因为读不到旧目录里的前端文件而打不开。扩展在安装成功后调用 `DshHost.stopHost()`：先按运行中任务检查（有任务则拒绝，不打断），再让共享进程停机并断开本窗口连接，然后才请求重载；重载后的窗口启动的是新安装的版本。交接失败时不重载，提示会说明新版本已安装但旧进程仍在运行，需要先停止它再重载。没有打开 DSH 视图时没有可查询的宿主，活动按“未知”处理，流程会先弹确认；DSH 已打开且空闲时直接安装与重载。

## 清单格式

清单必须是一个 JSON 对象，字段按下列顺序校验，第一个不符合的字段即整份拒绝，不会采用部分字段。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `schemaVersion` | 字符串 | 固定为 `dsh-vscode-update/v1` |
| `extensionId` | 字符串 | 扩展标识，小写 `publisher.name`，本扩展为 `deepseek-ai.dsh-vscode` |
| `version` | 字符串 | 严格 semver。只接受比已安装版本更新的版本 |
| `engines.vscode` | 字符串 | VSIX 声明的 VS Code 引擎范围，例如 `^1.96.0`。当前窗口的 VS Code 必须满足该范围 |
| `targetPlatform` | 字符串 | `universal`，或 `<平台>-<架构>`，例如 `win32-x64`、`darwin-arm64` |
| `url` | 字符串 | VSIX 下载地址。必须 HTTPS；明文 HTTP 只允许 `127.0.0.1`、`localhost`、`::1` 上的测试服务器 |
| `manifestUrl` | 字符串 | 可选，逐文件清单地址。HTTPS 源使用 URL，UNC 源使用同目录内的 `*.vsix.manifest.json` 文件名。 |
| `sha256` | 字符串 | VSIX 的 SHA-256，64 位小写十六进制 |
| `size` | 整数 | VSIX 精确字节数，必须为正整数，且不超过 1 GiB 的下载上限 |
| `publishedAt` | 字符串 | 发布时间，ISO 8601，必须带 `Z` 或时区偏移 |
| `releaseNotes` | 字符串 | 可选，发布说明，最多 4000 字符 |

```json
{
  "schemaVersion": "dsh-vscode-update/v1",
  "extensionId": "deepseek-ai.dsh-vscode",
  "version": "0.2.0",
  "engines": { "vscode": "^1.96.0" },
  "targetPlatform": "win32-x64",
  "url": "https://updates.example.lan/dsh/dsh-vscode-0.2.0.vsix",
  "sha256": "4f3817a12c5cda5e9de5f8a51f6bd8a452b4540959f420c609ecf48de42e9335",
  "size": 73400320,
  "publishedAt": "2026-11-20T09:30:00.000Z",
  "releaseNotes": "修复插件安装失败时的诊断显示。"
}
```

清单之外的多余字段会被忽略，便于以后增加字段；当前版本不会读取它们。

## 发布顺序

在公司服务器把一个发布目录映射成稳定的 HTTPS 地址，例如 `https://updates.example.lan/dsh/`。客户端一次性把该 URL 配为 `dsh.update.feedUrl`，每次发版在该目录放入带版本号的 VSIX 和逐文件清单，再替换 `release-feed.json`。发布机器可以向服务器文件夹复制文件，客户端通过 HTTPS 取清单和安装包。

Windows 客户端也可以直接使用已授权访问的 UNC 目录，例如 `\\fileserver\releases\dsh`。填到 VS Code 用户设置中，客户端用当前 Windows 用户的权限读取共享目录。发布人员先复制带版本号的 VSIX，再用 `publish-update.mjs --windows-share --vsix <VSIX路径> --release <release.json路径> --out <本地清单路径>` 生成更新清单和逐文件清单。先发布逐文件清单，再替换共享目录中的 `release-feed.json`。此模式下 `url` 和 `manifestUrl` 都使用同目录文件名。终端用户只需读取权限，发布账号才需要写入权限。

给公司电脑集中部署时，在首次启动 VS Code 前，由 IT 用设备管理工具下发 Windows 环境变量 `NODE_UNC_HOST_ALLOWLIST`，值为获准的发布服务器主机名或 IP。已有值时追加主机，多个主机用反斜杠分隔。部署完成后，从已加载新环境的登录会话重新启动 VS Code，再用 `DSH: Check for Updates` 验证。若通过公司安装器管理 VS Code 用户配置，也可将主机追加到 `security.allowedUNCHosts` 数组。 [VS Code 的 UNC 路径说明](https://code.visualstudio.com/docs/setup/windows#_working-with-unc-paths)

随公司安装器分发 VSIX 和 [共享主机配置脚本](../../apps/vscode/scripts/configure-update-share.ps1)。以下命令由安装器在使用 VS Code 的 Windows 用户身份下运行；设备级部署可以由具备管理员权限的部署工具使用 `-Scope Machine`。如果用户已经设置了同名的用户级环境变量，在该用户的配置中追加主机。仅当前启动脚本需要生效时使用 `-Scope Process`，并从同一进程启动 VS Code。

```powershell
.\configure-update-share.ps1 -ShareHost 'update-share' -Scope User
```

1. 用 `pnpm --dir apps/vscode run package:release -- --runtime <目录>` 生成 `dsh-vscode.vsix` 和 `release.json`。`release.json` 记录本次 VSIX 的 SHA-256、版本和运行时兼容结论。
2. 先把 VSIX 上传到内网 HTTPS 目录，并确认该地址可以下载到完整文件。
3. 再运行发布脚本写入清单。清单的下载地址是 `--base-url` 目录加上 VSIX 文件名：

```sh
node apps/vscode/scripts/publish-update.mjs --base-url https://updates.example.lan/dsh \
  --vsix apps/vscode/dsh-vscode.vsix --out apps/vscode/release-feed.json \
  --notes "修复插件安装失败时的诊断显示。"
```

4. 上传生成的 `*.vsix.manifest.json`，最后上传 `release-feed.json`。更新清单生效时，客户端引用的两个文件都应可读取。
5. 发布前用 `--verify` 复核现有清单与 VSIX 是否一致：

```sh
node apps/vscode/scripts/publish-update.mjs --verify --base-url https://updates.example.lan/dsh \
  --vsix apps/vscode/dsh-vscode.vsix --out apps/vscode/release-feed.json
```

脚本会流式计算 VSIX 的 SHA-256 和字节数，并与 `release.json` 记录比对。两者不一致、地址不是 HTTPS（loopback 测试除外），或 `--verify` 发现清单与包不符时，命令以非零状态退出并说明差异，不写出任何文件。

## 共享目录里放什么

共享目录是 `dsh.update.feedUrl` 指向的 UNC 目录。客户端读取 `release-feed.json`、`url` 指定的 VSIX 和可选的 `manifestUrl` 指定的逐文件清单。

| 文件 | 必需 | 说明 |
| --- | --- | --- |
| `dsh-vscode-<版本>.vsix` | 必需 | 文件名只能取 `dsh-vscode.vsix` 或 `dsh-vscode-<后缀>.vsix`；清单的 `url` 只写同目录文件名，不能带路径。用版本号命名，便于回滚和人工核对 |
| `*.vsix.manifest.json` | 增量更新需要 | 对应 VSIX 的逐文件清单，必须在更新清单生效前就位。 |
| `release-feed.json` | 必需 | 固定文件名。用 `publish-update.mjs --windows-share` 生成，保存为无 BOM 的 UTF-8；手改或用 ANSI 编辑器另存会让整份清单被拒绝 |
| 上一版 VSIX | 建议保留 | 手工回滚用。保留当前版与上一版即可，每份约 310 MB；旧文件不影响更新检查，确认新版可用后再删 |
| `release.json` | 不必上传 | 客户端不读；发布机用它校验 VSIX 的摘要（其中记录了 `size` 时也校验字节数），建议与构建产物一起归档 |
| `SHA256SUMS.txt` | 可选 | 人工核实用；摘要已写在清单里 |
| 安装与回滚说明 | 可选 | 新机器首次安装直接用 VSIX，不经过清单 |

不要放在共享目录里的：模型 API key、`.env`、`profile/`、会话目录。凭据只经 `DSH: Set Private Endpoint API Key` 或机器环境变量进入客户端。

文件名不影响安装：客户端按清单的 `url` 读取共享目录里的文件，下载完成后在自己的存储里改名为 `dsh-vscode-<版本>.vsix` 再安装。共享目录里叫 `dsh-vscode.vsix` 或 `dsh-vscode-0.2.4.vsix` 都能用，只要清单的 `url` 与文件名完全一致、且不带路径。推荐带版本号：旧的包可以留在同一个目录里用于回滚，人工核对也直观；沿用固定名覆盖时，复制过程中的包会被个别客户端读到，校验失败后它们会在下次检查时重试。

发布与替换规则：

1. 先复制 VSIX。用版本号命名时清单还指向旧文件，复制中的新文件不会有人读到；清单最后上线，客户端就看不到指向缺失文件的版本。若坚持沿用同一个文件名覆盖，先写 `.tmp` 再改名。
2. 清单也用临时名写入再改名，避免客户端读到半份 JSON。读到损坏清单只会记日志、不升级。
3. 一个目录只发布一个平台。清单的 `targetPlatform` 是单值，本包为 `win32-x64`；需要 macOS/Linux 时另建目录并给那些用户配置各自的 `dsh.update.feedUrl`，或发布 `universal` 包。
4. 版本号必须严格递增。同版本重新打包既不能覆盖安装，也不会被清单接受（检查只接受严格更新的版本）。
5. 共享目录必须是 UNC 路径（`\\服务器\共享\...`），盘符路径会被拒绝；终端用户只需读取权限，发布账号才需要写入权限。
6. 清单读取上限 64 KB、请求 15 秒超时；VSIX 下载上限 1 GiB。
7. 首次上线时旧客户端还没有检查逻辑，仍需手工安装一次；之后才能靠清单分发。

## 日常发布：四条命令

共享目录更新使用带版本号的 VSIX、对应的逐文件清单和固定名称的 `release-feed.json`。下面用公司默认路径举例。发布机没有 Node 时，可用下一节的 `publish-share.ps1` 复制开发机生成的逐文件清单并发布。

```powershell
$share = '\\update-share\DeepseekHarness_VSCode'

# 1) 复制新包到共享目录，文件名带版本号。此时清单还指向旧包，不会有人读到新文件。
Copy-Item apps\vscode\dsh-vscode.vsix "$share\dsh-vscode-0.2.4.vsix"

# 2) 对共享目录里的这份包生成清单（脚本会算 SHA-256 和字节数，并与 release.json 比对）。
node apps/vscode/scripts/publish-update.mjs --windows-share `
  --vsix "$share\dsh-vscode-0.2.4.vsix" --release apps\vscode\release.json `
  --out "$env:TEMP\release-feed.json" --notes "本次更新说明"

# 3) 复核清单与包一致。
node apps/vscode/scripts/publish-update.mjs --verify --windows-share `
  --vsix "$share\dsh-vscode-0.2.4.vsix" --release apps\vscode\release.json --out "$env:TEMP\release-feed.json"

# 4) 先发布逐文件清单，再用临时名替换更新清单。
Copy-Item "$env:TEMP\dsh-vscode-0.2.4.vsix.manifest.json" "$share\dsh-vscode-0.2.4.vsix.manifest.json"
Copy-Item "$env:TEMP\release-feed.json" "$share\release-feed.json.tmp"
Move-Item -Force "$share\release-feed.json.tmp" "$share\release-feed.json"
```

首次通过这一地址安装新版时，客户端会在窗口重载前缓存验证通过的 VSIX 和逐文件清单，作为下一次更新的基线。成功使用增量时，DSH 输出通道会记录下载和复用的字节数。后续更新会尝试复用匹配的压缩数据，并校验组装后整个 VSIX 的字节数和 SHA-256。缺少基线、分段读取失败或校验不通过时，客户端会下载整包。HTTPS 发布目录还需要支持 HTTP Range。

第 4 步之后，客户端在下次启动或最多 60 分钟后看到提示，用户也可以在命令面板执行 `DSH: Check for Updates` 立即检查。发布后先在一台试点机上确认提示的版本、说明和「安装并重载」都正常，再通知大家。

发新版前必须先升版本号，否则客户端不会提示：`apps/vscode/package.json` 的 `version` 必须等于内置运行时版本（`packages/bundle/base/package.json` 的 `@deepseek-ai/dsh-base` 版本），打包脚本会强制两者相等。改完两个版本号后重跑构建与运行时装配，再执行 `package:release` 生成新的 `dsh-vscode.vsix` 和 `release.json`。

清单写错、版本不够新、包与清单不符时，客户端只在日志里说明原因，不会升级、也不影响当前使用；确认问题后按上面的顺序重发即可。回滚时把上一版 VSIX 手工装回去，已安装的会话与配置不会丢。

## 公司电脑没有 Node 时

终端用户完全不需要 Node：VSIX 里已经带了 `node.exe`（v24.19.0）、pnpm 和整套 DSH 运行时，更新检查、下载、校验和安装都跑在 VS Code 与这个内置 Node 里。机器上不需要装 Node、Python 或任何运行时。

需要 Node 的只有**构建**新的 VSIX，这步在开发机上做。**生成整包更新清单不需要 Node 或源码**：VSIX 本身就是 zip，里面已经有 `extension/package.json`（发布者、名称、版本、VS Code 引擎范围）和 `extension/runtime/standalone-runtime.json`（平台与架构），脚本直接读这两处，再自己算 SHA-256 和字节数。

把 `publish-share.ps1`、VSIX 和开发机通过 `release-manifest.mjs` 生成的同名 `.vsix.manifest.json` 放在同一个文件夹。也可以用 `-EntryManifest` 指定逐文件清单路径。仅提供 VSIX 时发布整包更新。在公司电脑上执行（Windows PowerShell 5.1 即可，不需要任何依赖）：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\publish-share.ps1 -Share '\\update-share\DeepseekHarness_VSCode' -Notes "本次更新说明"
```

从共享盘或 U 盘拷来的脚本可能被标记为远程文件，用 `-ExecutionPolicy Bypass` 执行，或先运行一次 `Unblock-File .\publish-share.ps1`。

也可以完全不在公司电脑上跑脚本：在开发机用 Node 版或这个脚本生成好 `release-feed.json`，再把 VSIX 和逐文件清单拷进共享目录，最后替换更新清单。

脚本只依赖那一个 VSIX，做四件事：

1. 从 VSIX 内部读发布者、名称、版本、引擎范围和平台；`-Version` 只做一致性校验，和包内版本不一致就拒绝，避免把旧包按新版本号发出去。
2. 把 VSIX 以 `dsh-vscode-<版本>.vsix` 复制进共享目录，先写 `.tmp`、校验摘要后再改名。
3. 如提供逐文件清单，验证它匹配 VSIX 并复制到共享目录。将更新清单写入 `release-feed.json.tmp`，再改名为 `release-feed.json`。
4. 重新读回共享目录里的清单，逐项确认版本、摘要、文件名、大小和平台，再打印结果。

可选参数：`-Vsix <路径>` 指定包，`-Platform` 覆盖平台，`-Notes` 写更新说明，`-LocalTest` 只用于在本机临时目录演练（客户端仍然不接受本地盘路径）。

本机用 Windows PowerShell 5.1 实测：只放 VSIX 和脚本的目录里生成的清单，通过扩展自带的 `parseUpdateManifest`（共享模式）和 `publish-update.mjs --verify --windows-share`；`-Version` 与包内版本不符会被拒绝；盘符路径会被拒绝。

仍然要记住：脚本不会替你升版本，它发布的就是这个 VSIX 里的版本。客户端只接受比自己新的版本，所以第一个可更新的版本必须先升 `apps/vscode/package.json` 和 `packages/bundle/base/package.json`，重建运行时后再打包发布。
## 在开发机构建并生成清单，再整体导入

推荐做法：构建和生成清单都在开发机完成，公司那边只做拷贝。清单在共享模式下只记录 VSIX 的**文件名**，不记录共享路径，所以在任何机器生成的清单都能用，只要文件名不变。

1. 在开发机升版本并构建新的 VSIX（`package:release` 生成 `dsh-vscode.vsix` 和 `release.json`）。
2. 建一个空的暂存文件夹，例如 `dist-share\`，当作共享目录的副本。
3. 对暂存文件夹发布一次，得到版本命名的 VSIX 和清单：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\apps\vscode\scripts\publish-share.ps1 `
  -Vsix .\apps\vscode\dsh-vscode.vsix -Share .\dist-share -LocalTest -Notes "本次更新说明"
```

4. 把 `dist-share\dsh-vscode-<版本>.vsix` 拷到公司共享目录，拷完核对摘要与清单一致：

```powershell
(Get-FileHash '\\...\dsh-vscode-<版本>.vsix' -Algorithm SHA256).Hash.ToLower()
# 应等于 release-feed.json 里的 sha256
```

5. 如本地目录生成了逐文件清单，先复制它。最后再拷 `dist-share\release-feed.json`。清单最后到位，客户端就不会看到指向缺失文件的版本。
6. 在一台试点机上执行 `DSH: Check for Updates`，确认版本、说明和「安装并重载」都正常，再通知大家。

两条注意：清单里的文件名、大小、SHA-256 和包是绑定的，**改名或重新打包就要重新生成清单**；拷贝过程如果中断，共享目录里可能留下不完整的包，先核对摘要或重新拷一次，再换清单。

## 版本号怎么升

判断"有没有更新"只比较清单里的 `version` 和机器上已装扩展的版本，用的是严格 semver 的 `gt`。预发布版本同样参与比较，规则如下：

| 从 → 到 | 会提示更新 | 说明 |
|---|---|---|
| `0.2.5-alpha.1` → `0.2.5-alpha.2` | 会 | 数字标识符按数值比较 |
| `0.2.5-alpha.2` → `0.2.5-alpha.10` | 会 | 按数值 10 > 2，不是字符串比较 |
| `0.2.5-alpha.9` → `0.2.5-beta.1` | 会 | 标识符按 ASCII 比较，`beta` 大于 `alpha` |
| `0.2.5-alpha.2` → `0.2.5` | 会 | 正式版高于同号预发布版 |
| `0.2.5` → `0.2.5+build.1` | 不会 | 构建元数据不参与优先级比较 |
| `0.2.5-alpha.2` → `0.2.5-alpha.02` | 整份拒绝 | `02` 不是合法数字标识符（前导零） |

另外两点：预发布标识符区分大小写，建议统一小写（`alpha` 与 `Alpha` 是两个不同标识符）；文件名里的版本号只是给人看的，真正决定比较的是清单 `version`，两者与 VSIX 内 `package.json` 的版本必须一致——发布脚本按包内版本命名并写入清单，正常流程不会出现不一致。

## HTTPS 与信任模型

- URL 模式使用 HTTPS，明文 HTTP 只用于 loopback 测试。扩展拒绝 HTTP 重定向。Windows 共享模式只读取设置指定目录里的清单和该清单命名的文件，不从清单跟随 URL、绝对路径或父目录。
- 客户端只安装通过校验的包：下载时边写边算 SHA-256，字节数与清单一致、摘要与清单一致之后，才把文件从临时名改到 `dsh-vscode-<版本>.vsix`。任何一步失败都会删除临时文件，当前安装继续可用。
- 信任锚点是提供清单的源站：能修改清单的人可以发布任意包。SHA-256 只能发现传输损坏、文件被替换或清单与包不匹配，不能防御恶意发布端。清单目录必须和 VSIX 目录一样按内网权限控制，发布脚本本身不携带任何凭据。
- 扩展不验证 VSIX 签名：从文件安装走的是 VS Code 的本地安装通道，摘要校验是唯一的完整性检查。不要把 `dsh.update.feedUrl` 指向不受控的服务器。
- 下载上限 1 GiB，清单请求 15 秒超时。自动检查失败时只把原因写入 DSH 输出通道，不弹窗、不影响当前安装；手动命令由用户发起，因此会直接显示失败原因。

## 首次上线

已经安装的客户端没有更新检查，无法自己发现新版本，因此第一次必须由部署方手工交付一个具备查询能力的 VSIX：

1. 按 [部署说明](DEPLOY.md) 的正常入口安装新的 VSIX，保持扩展标识 `deepseek-ai.dsh-vscode` 不变。
2. 重载窗口，确认 DSH 视图、会话历史和插件配置都还在：VSIX 覆盖安装保留扩展的全局存储。
3. 在能读取公司共享目录的试点机器上运行 `DSH: Check for Updates`，确认读到的版本、说明和来源正确。普通用户安装公司版即可使用预置更新源和间隔。

从这一版开始，后续版本通过清单分发。仍停留在旧版的机器需要手工安装一次。

## 回滚

- **客户端回滚。** 手工安装上一版 VSIX 即可，全局存储（会话、凭据、配置）保持不变。回滚后已安装版本高于清单版本，更新检查不再提示，这是预期行为：检查只接受更新的版本。
- **清单回滚。** 发布端发现问题时，把清单换回旧内容只能让尚未升级的客户端看不到新版本；已经升级的客户端不会自动降级。要覆盖已经升级的机器，需要按旧内容重新打包一个版本号更高的 VSIX，再用正常流程发布。
- **停止分发。** 删除或清空清单地址（把 `dsh.update.feedUrl` 设为空）即可停止所有自动检查；已经弹出的提示无法收回，但用户选择「稍后」不会安装任何东西。
- **已验证文件。** 下载并校验成功、但因为目标任务在运行而没有安装的包位于扩展全局存储的 `updates` 目录（`dsh-vscode-<版本>.vsix`）。需要时可以手工安装该文件，或在任务结束后再次运行 `DSH: Install Update` 复用，无需重新下载。每次下载会在该目录新增一个版本文件；确认新版本可用后可以删除旧文件，删除不影响已安装的扩展。

## 故障排查

| 现象 | 原因与处理 |
| --- | --- |
| 从不出现更新提示 | `dsh.update.feedUrl` 为空，或 `dsh.update.checkIntervalMinutes` 为 `0`。手动命令会直接说明是哪种情况 |
| 提示「内网更新源中的版本不适用于当前窗口」 | 原因里写明是哪一项不符：扩展标识、版本、VS Code 引擎范围或目标平台 |
| 不提示但日志显示 `not newer than the installed` | 清单版本不高于已安装版本。回滚场景属预期，正常发布请提升版本号 |
| 日志显示 `the feed requires VS Code …` | 客户端的 VS Code 低于该包的引擎范围。升级 VS Code 或发布覆盖更低版本的包 |
| 日志显示 `the package targets linux-x64` | 清单只提供其他平台的包。为当前平台重新打包，或发布 `universal` 包 |
| 日志显示 `digest-mismatch` 或 `size-mismatch` | 上传的文件与清单不符。重新上传 VSIX，再用 `--verify` 复核清单，客户端保持旧版本 |
| 日志显示 `UNC host '…' access is not allowed` | Windows 上的 VS Code 拒绝读取该 UNC 主机。在 VS Code 用户设置 `security.allowedUNCHosts` 中加入经公司批准的发布服务器主机名或 IP，保留已有条目。完全退出并重新打开 VS Code，再运行 `DSH: Check for Updates`。如果 Windows 资源管理器也无法打开 `release-feed.json`，请检查网络和共享读取权限。 [VS Code 的 UNC 路径说明](https://code.visualstudio.com/docs/setup/windows#_working-with-unc-paths) |
| 日志显示 `could not be read` / `HTTP 503` | 内网不可达或源站异常。不影响当前安装，恢复后下一次检查或手动命令重试 |
| 安装后窗口没有重载 | 包已安装，手动重载窗口即生效；提示会说明这一点 |
| 提示「未能自动切换到新版本」且说明旧 DSH 进程未停止 | 新版本已安装，但共享进程拒绝了停机（通常还有任务或正在退出）。停止该进程后重载窗口即可；已下载的包不需要重新下载 |
| 工作区里设置了 `dsh.update.feedUrl` 但不生效 | 该设置是应用级，工作区值被忽略；在用户设置或部署策略中配置 |

## 验收清单

用两份真实测试 VSIX（版本号连续，例如 `0.1.0` 和 `0.1.1`）在独立 VS Code 配置和测试工作区中逐项确认。每一项都记录实际命令、输出和结果。

| 项目 | 操作 | 期望 |
| --- | --- | --- |
| 两版真实包 | 按发布顺序上传 `0.1.1` 的 VSIX 和清单，客户端为 `0.1.0` | `DSH: Check for Updates` 显示 `0.1.1`、说明和下载地址 |
| 安装 | 在提示中选择「安装并重载」 | 扩展升级到 `0.1.1`，VSIX 摘要与 `release.json` 一致 |
| 重载 | 安装后观察窗口 | 窗口自动重载，DSH 视图恢复可用 |
| 旧进程交接 | 重载后查看进程与聊天页 | 旧的共享 DSH 进程已退出，新窗口启动的是已安装版本，聊天页能打开 |
| 旧会话保留 | 重载后打开升级前的会话 | 会话历史、工作区绑定和插件配置都在 |
| 取消 | 选择「稍后」；再运行安装并在下载进度中选择取消 | 不安装、不改动当前版本，稍后可重试 |
| 错误摘要 | 上传与清单不符的 VSIX | 安装被拒绝，日志说明 `digest-mismatch`，当前版本继续可用 |
| 错误扩展标识 | 清单写其他 `extensionId` | 不提示安装，原因写明期望标识与实际读取值 |
| 断网 | 断开内网后等待自动检查，再运行手动命令 | 自动检查只写日志；手动命令显示失败原因；当前会话和已安装版本不受影响，恢复后可重试 |
| 运行中任务 | 任务运行期间安装 | 先询问再安装；选择取消时保留已验证文件，任务不被中断 |

## 验证记录（2026-11-24）

用本机回环 HTTP 服务与 `\\localhost\E$` 管理共享各跑一遍：

| 场景 | 输入 | 结果 |
| --- | --- | --- |
| 清单合法、版本更高 | `version` 9.9.9 | 输出通道记录 `dsh: update 9.9.9 is available ...`，并弹出安装提示 |
| 下载与校验 | 374,568,563 字节 VSIX | 记录 `verified ... (374568563 bytes)`，文件落在 `globalStorage/.../updates/` |
| 摘要不符 | `sha256` 全 0 | `digest-mismatch`，暂存目录被清空，不保留半成品 |
| 同版本 | 0.2.3-alpha.2 | `version 0.2.3-alpha.2 is not newer than the installed ...`，不提示 |
| 有任务在运行 | 已下载待安装 | 提示"已下载并通过校验，但当前有任务在运行…现在安装吗？" |
| 内网共享模式 | `\\localhost\E$\...` | 清单与 VSIX 均从共享读取并通过校验 |

`dsh.update.feedUrl` 只接受 Windows UNC 共享目录（`\\服务器\共享\...`）或 HTTP(S) 地址。填本地盘路径会直接报"the update feed <路径> must be a UNC share directory or an HTTP(S) URL"。
## Automatic UNC allowlist (2026-12-08)

VS Code 1.78+ blocks UNC access unless the host is listed in `security.allowedUNCHosts` (or the user confirms a per-host prompt). The default feed is a UNC directory and operators do not manage VS Code security settings, so the extension adds the feed host itself before every update check: it reads the configured `dsh.update.feedUrl`, extracts the host from the `\\host\share` path, and appends it to `security.allowedUNCHosts` as a global user setting when missing. The write is silent and logged; when a policy or a locked setting refuses it, the extension logs the exact host and continues with the existing settings, so the failure surfaces as the normal feed-unreachable message instead of an unrelated security error.

This runs through the update controller's `beforeCheck` hook, so manual checks, the activation check, and the periodic check all get the same behavior. A feed that is not a UNC path (an HTTPS URL or a local drive) needs no entry and is left untouched.

Manual VSIX installation keeps VS Code's own reload prompt; that prompt belongs to the platform and cannot be suppressed by the extension. The in-app flow avoids it by installing the verified VSIX and reloading the window in one action.
