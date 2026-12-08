---
description: "面向 profile 内所有 Agent 的确定性 shell 命令守卫：在命令执行前拦截目标落在工作区之外或网络共享上的批量删除与磁盘操作。"
kind: "package-bundle"
---

# @deepseek-ai/dsh-shell-guard

[English](README.md) | 中文

## 概述

当命令文本要求批量删除，或要求执行目标无法证明位于工作区内的磁盘操作时，在命令运行前将其拦截。判定是确定性的：只读取命令字符串和本次调用的 `workdir`，从不询问模型。

## 目录

- [使用本包](#use-this-package)
- [规则](#rules)
- [配置](#configuration)
- [网络共享](#network-shares)
- [安装](#install)
- [Model Experience](#model-experience)
- [已知限制与后续工作](#known-limitations)

<a id="use-this-package"></a>
## 使用本包

在 profile 中挂载这一行，或把目录作为 bundle 安装。这个守卫存在的原因：文件沙箱回答“这个路径是否可写”，审批策略回答“是否应该询问用户”，两者都不回答“这条命令是否即将删除工作区之外的东西”——而那正是 agent 自己清理临时文件时，删掉 harness、其他工具或用户仍然需要的状态的场景。

守卫通过 `ctx.tools.guard()` 注册。该注册是单调的：后续 `tools/pre-execute` 监听器无法把拒绝改回允许；它作用于 profile 内的所有 Agent，包括子 Agent 和委托的子任务。

<a id="rules"></a>
## 规则

| 规则 | 拒绝 | 示例 |
|---|---|---|
| `disk-operation` | 磁盘、分区或文件系统结构变更 | `diskpart`、`format C:`、`mkfs.ext4`、`dd if=` |
| `outside-workspace` | 递归或批量删除的解析目标位于所有工作区根之外 | `Remove-Item -Recurse E:\other`、`del /s C:\Windows\Temp` |
| `network-path` | 删除的目标或其 `workdir` 是网络共享（`\\host\share`），或属于声明为网络盘的盘符 | `Remove-Item -Recurse \\fileserver\share\data`、`rm -rf //nas/data` |
| `unresolved-target` | 删除目标只在运行时才存在，或没有指定目标而作用于整个范围 | `rd /s /q %TEMP%\x`、`rm -rf $env:TEMP/x`、`git clean -xdf` |
| `broad-target` | 面向根目录或一切的删除 | `rm -rf /`、`rm -rf ..`、`rd /s C:\` |
| `workdir-outside-workspace` | 任何在工作区之外的目录中运行的批量删除 | `workdir: D:\elsewhere` |

不命中任何规则的命令照常运行，包括目标解析后位于工作区内的删除：`Remove-Item -Recurse .tmp\old` 会被允许。

<a id="configuration"></a>
## 配置

```yaml
- id: shell-guard
  name: '@deepseek-ai/dsh-shell-guard'
  config:
    workspaceRoot: E:\project          # required if process.cwd() is not the workspace
    additionalRoots: [E:\project-scratch]
    allowCommands: ['pnpm run clean']  # case-insensitive exceptions to rules other than shared-drive deletion
    shellTools: [pwsh, bash, shell]    # tool names whose `command` argument is inspected
    protectNetworkPaths: true          # network shares are never deleted
    networkPathMode: no-delete         # or read-only: also refuse writes and edits on the share
    protectedDriveLetters: [Z]         # mapped drives whose letter points at a share
    enabled: true
```

省略 `workspaceRoot` 时，优先使用宿主提供的调用会话目录，其次使用宿主的 `process.cwd()`。如果宿主没有提供会话目录，且进程目录与项目目录不同，请显式设置 `workspaceRoot`。命令前缀匹配 `allowCommands` 时，可豁免 `network-path` 以外的规则。

<a id="network-shares"></a>
## 网络共享

位于 `\\host\share` 之下的目标或 `workdir`（或位于 `protectedDriveLetters` 所列盘符之下）会被 `network-path` 拒绝：对**每一次**删除都成立，无论是否带 `-Recurse`，即使该共享被列在 `additionalRoots` 中也是如此。在共享上打开的会话同样处理，因为规则读取的是调用的工作目录而不只是目标：`workdir: \\server\share\project` 下的 `Remove-Item -Recurse build` 会被拒绝，尽管目标看起来“在工作区内”。

命令匹配 `allowCommands` 或在完全权限下获得执行许可时，`network-path` 仍会拒绝共享盘删除。守卫会检查 Git 或经包装命令调用的 Shell 删除操作是否显式指向受保护盘符或 UNC 路径。

`networkPathMode` 决定是否允许在共享上编辑：

- `no-delete`（默认）——读取、打开和写入不变，所有删除被拒绝。
- `read-only`——点名共享的写入动词和输出重定向也会被拒绝（`network-write`），agent 可以读取和分析共享但不能修改。

两种模式下，共享上的读取、列目录和打开文件都不受影响：守卫只检查删除、磁盘操作以及（`read-only` 下的）写入，因此 `Get-ChildItem \\server\share` 和编辑器打开 UNC 目录的行为与之前一致。

<a id="denial"></a>
## 一次拒绝的样子

```
shell-guard blocked this call (rule unresolved-target).
command: rd /s /q %TEMP%\dsh-OzajuK
why: "rd /s" targets %TEMP%\dsh-OzajuK, which expands at run time
target: %TEMP%\dsh-OzajuK
workspace roots: E:\project
safe alternative: keep the operation inside the workspace, or move the target into a quarantine
directory there and delete it after the user confirms. ...
```

命令体不会运行。模型看到的是本次调用的错误结果，因此可以选择工作区内的路径，而不是重试同一条命令。

<a id="install"></a>
## 安装

该目录是可安装的 bundle：用 `plugin_manager` 的 `install_bundle` 把此目录作为 `target`，或在**插件 → 添加插件**中选择本地目录。用同样的方式移除即可停止守卫。

<a id="model-experience"></a>
## Model Experience

Indirectly, through the fixed denial reason the tool executor renders as the refused call's error result; the guard adds no request content of its own.

#### KV Cache effect

无；守卫只改变被拒绝调用的结果，不发送额外的请求上下文。

## 已知限制与后续工作

<a id="known-limitations"></a>

- **它读取文本，而不是实际效果。** `cmd /c` 嵌套、变量间接、base64 载荷或编译后的辅助程序可以用不命中规则的方式表达同样的删除。守卫降低这类错误的概率，但不是安全边界；沙箱与可逆操作仍是保证。
- **目标提取是保守的。** 无法证明目标时一律拒绝。运行时拼出的合法路径会被拒，直到调用方给出字面路径，或在部署中加入 `allowCommands`。
- **不衡量规模。** 工作区内的递归删除无论删掉多少都会通过；按条目计数需要在每次调用前读取文件系统。
- **映射盘在命令文本里与本地盘无异**，因此只有其盘符列在 `protectedDriveLetters` 中时才受保护。
- **由 agent 启动的程序执行的删除**不会在命令文本中携带路径，任何文本规则都看不到。若共享必须在“允许 agent 运行任意程序”的前提下存活，请在文件服务器或 NTFS 层面对该账户设为只读。
- **`workspaceRoot` 默认取宿主的 `process.cwd()`**，不是会话的当前目录。用 `workdir` 切换过目录的会话仍按本次调用的 `workdir` 解析相对目标，因此单次调用是正确的；但在别处启动的宿主需要显式配置。

### 开发备注

组合包补丁为 profile 中的每个 Agent 注册守卫。
