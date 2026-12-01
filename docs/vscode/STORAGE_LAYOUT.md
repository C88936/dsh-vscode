# DSH for VS Code 的数据放在哪

扩展安装目录只读，所有可变数据都在 VS Code 的 `globalStorage` 下，按用途分成几块。默认位置（Windows）：

```
%APPDATA%\Code\User\globalStorage\deepseek-ai.dsh-vscode\
```

如果用了独立的 `--user-data-dir`，则在该目录的 `User\globalStorage\deepseek-ai.dsh-vscode\` 下。

## 目录与用途

| 路径 | 内容 | 为什么放这里 |
| --- | --- | --- |
| `home\` | DSH_HOME：会话、非会话存储、凭据、匿名标识 | 与桌面版 DSH 的 `~\.dsh` 隔离，VS Code 版有自己的会话空间；卸载扩展不会删除它（VS Code 的卸载不清理 globalStorage） |
| `home\sessions\<编码后的工作目录>\<session-id>\session.v4.jsonl.zstd` | 每个会话一份只追加的 JSONL，zstd 压缩 | 一个会话一个目录，便于整体归档/导出；按工作目录编码分组，同一项目的历史会话聚在一起；只追加 + 压缩保证可回放且体积可控 |
| `home\storages\` | 非会话的键值状态（界面偏好、上次选择等） | 与会话日志分开，删会话不影响界面状态 |
| `home\.credentials.yaml` | 本机凭据 | 只在本机、只属于当前用户；不进 profile，也不进仓库 |
| `profile\` | `cordis.yml`、`cordis.patch.yml`、`package.json`、`pnpm-workspace.yaml` | 每个安装一份组合配置；插件与插件配置在这里改动，重装会话数据不丢 |
| `runtime\` | 独立运行时（Node、pnpm、Office payload、DSH 包）；共享宿主启动时使用 | 扩展更新会替换安装目录，运行时独立存放才能跨版本复用 |
| `connections\` | 多窗口共享宿主的连接状态与日志 | 同一台机器多个 VS Code 窗口共用一份宿主时，状态集中在这里 |
| `shared-launch\` | 共享宿主的启动记录 | 让第二个窗口能找到已启动的宿主，避免重复拉起 |
| `updates\` | 已下载并校验通过、等待安装的 VSIX | 安装前先落盘校验，安装失败不会破坏当前版本 |
| `workspace\` | 空窗口时的默认工作目录 | 没有打开文件夹时给文件工具一个根目录，首次使用时创建 |

## 任务执行时的临时数据

| 位置 | 内容 |
| --- | --- |
| 打开的项目目录 | Agent 的读写都在这里（`workspace-write` 沙箱限制在此根目录内） |
| `%TEMP%\dsh-vscode-runtime-deploy-*` | 运行时部署的临时目录，完成后删除 |
| `.tmp\`（仓库根，仅开发时） | 构建产物、打包中间件、验证脚本的临时数据，已在 `.gitignore` |

## 换机器、换账户、换 profile

会话只属于当前的 Windows 用户、当前 VS Code 用户数据目录、当前 profile。默认 profile 读 `%APPDATA%\Code\User\globalStorage\deepseek-ai.dsh-vscode\home`；命名 profile 读 `...\Code\User\profiles\<profile-id>\globalStorage\deepseek-ai.dsh-vscode\home`；用 `--user-data-dir` 启动时读该目录下的 `User\`；`Code - Insiders` 读它自己的目录。换其中任何一个，看到的都是另一份（空的）`home`，旧会话仍留在原目录。会话还按编码后的工作目录分组，打开另一个文件夹时侧栏展示的是那个工作区的会话。

## 体积与清理

会话日志是主要增长项，单会话大小与工具输出量直接相关。`home\sessions` 可以整体备份或归档；删除某个会话目录不影响其它会话。`updates\` 里的 VSIX 在安装完成后可删。`connections\` 里的日志可删，宿主重启后会重建。

## 备份建议

要保留会话历史，备份 `home\` 即可（`profile\` 视是否需要保留插件配置一起备份）。不要备份 `runtime\`、`updates\`、`connections\`：它们依赖当前安装版本，恢复后会被重建。
