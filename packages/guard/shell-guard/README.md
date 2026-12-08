---
description: "Deterministic shell command guard for every Agent in a profile: refuses bulk deletes and disk operations whose targets fall outside the workspace or on a network share, before the command runs."
kind: "package-bundle"
---

# @deepseek-ai/dsh-shell-guard

English | [中文](README.zh.md)

## Summary

Blocks a shell command before it runs when the command text asks for a bulk delete or a disk operation whose targets are not provably inside the workspace. The decision is deterministic: it reads the command string and the call's `workdir`, never a model.

## Table of Contents

- [Use this package](#use-this-package)
- [Rules](#rules)
- [Configuration](#configuration)
- [Network shares](#network-shares)
- [Install](#install)
- [Model Experience](#model-experience)
- [Known Limitations and Deferred Work](#known-limitations)

<a id="use-this-package"></a>
## Use this package

Mount the row in a profile, or install the directory as a bundle. The guard exists because a file sandbox answers "may this path be written" while an approval policy answers "should a person be asked". Neither answers "is this command about to delete something outside the workspace", which is the case where an agent's own scratch cleanup removes state the harness, another tool, or the user still needs.

The guard registers through `ctx.tools.guard()`. That registration is monotonic — a later `tools/pre-execute` listener cannot turn a denial back into permission — and it applies to every Agent in the profile, including subagents and delegated children.

<a id="rules"></a>
## Rules

| Rule | Denies | Example |
|---|---|---|
| `disk-operation` | Disk, partition, or filesystem-structure changes | `diskpart`, `format C:`, `mkfs.ext4`, `dd if=` |
| `outside-workspace` | Recursive or bulk delete whose resolved target sits outside every workspace root | `Remove-Item -Recurse E:\other`, `del /s C:\Windows\Temp` |
| `network-path` | Delete whose target or `workdir` is a network share (`\\host\share`) or a drive letter declared network-backed | `Remove-Item -Recurse \\fileserver\share\data`, `rm -rf //nas/data` |
| `unresolved-target` | Delete whose target only exists at run time, or that names no target and acts on its whole scope | `rd /s /q %TEMP%\x`, `rm -rf $env:TEMP/x`, `git clean -xdf` |
| `broad-target` | Delete aimed at a root or at everything | `rm -rf /`, `rm -rf ..`, `rd /s C:\` |
| `workdir-outside-workspace` | Any bulk delete that runs in a directory outside the workspace | `workdir: D:\elsewhere` |

Commands that match no rule run unchanged, including deletes whose targets resolve inside the workspace: `Remove-Item -Recurse .tmp\old` is allowed.

<a id="configuration"></a>
## Configuration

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

A row that omits `workspaceRoot` uses the calling Session's directory when the Host exposes it and the Host's `process.cwd()` otherwise. Set `workspaceRoot` explicitly when the Host does not expose the Session directory and its process directory differs from the project. `allowCommands` exempts matching prefixes from all rules except `network-path`.

<a id="network-shares"></a>
## Network shares

A target or `workdir` under `\\host\share` — or under a drive letter listed in `protectedDriveLetters` — is denied by `network-path` for **every** delete, with or without `-Recurse`, and including when the share is listed in `additionalRoots`. A Session opened *on* the share is treated the same way, because the rule reads the call's working directory rather than only its targets: `Remove-Item -Recurse build` with `workdir: \\server\share\project` is denied even though the target is "inside the workspace".

The `network-path` denial also applies to commands that match `allowCommands` and calls approved for Full access. The guard inspects explicit protected-drive or UNC delete targets in Git and wrapped shell commands.

`networkPathMode` decides whether edits are allowed on the share:

- `no-delete` (default) — reads, opens, and writes are unchanged; every delete is refused.
- `read-only` — write verbs and output redirection that name the share are refused too (`network-write`), so the agent can read and analyze the share but not modify it.

Reads, listings, and opening files on the share are unaffected in both modes: the guard inspects only deletes, disk operations, and (in `read-only`) writes, so `Get-ChildItem \\server\share` and an editor opening a UNC folder behave as before.

<a id="denial"></a>
## A denial looks like this

```
shell-guard blocked this call (rule unresolved-target).
command: rd /s /q %TEMP%\dsh-OzajuK
why: "rd /s" targets %TEMP%\dsh-OzajuK, which expands at run time
target: %TEMP%\dsh-OzajuK
workspace roots: E:\project
safe alternative: keep the operation inside the workspace, or move the target into a quarantine
directory there and delete it after the user confirms. ...
```

The body does not run. The model sees the reason as the call's error result, so it can choose a path inside the workspace instead of retrying the same command.

<a id="install"></a>
## Install

The directory is an installable bundle: `plugin_manager` `install_bundle` with this directory as `target`, or **Plugins → Add plugin** for a local directory. Remove it the same way to stop guarding.

<a id="model-experience"></a>
## Model Experience

Indirectly, through the fixed denial reason the tool executor renders as the refused call's error result; the guard adds no request content of its own.

#### KV Cache effect

None; the guard changes only the result of a refused call and sends no additional request context.

## Known Limitations and Deferred Work

<a id="known-limitations"></a>

- **It reads text, not effects.** `cmd /c` nesting, variable indirection, base64 payloads, or a compiled helper can express the same deletion without matching a rule. The guard lowers the probability of this mistake; it is not a security boundary. The sandbox and reversible operations remain the guarantees.
- **Target extraction is conservative.** When the guard cannot prove the target, it denies. A legitimate command that builds a path at run time is refused until the caller names a literal path or the deployment adds `allowCommands`.
- **Size is not measured.** A recursive delete inside the workspace passes regardless of how much it deletes. Counting entries would require reading the filesystem before every call.
- **A mapped drive looks local in the command text**, so it is protected only when its letter is listed in `protectedDriveLetters`.
- **A delete performed by a program the agent starts** carries no path in the command text, so no text rule can see it. Where the share must survive an agent allowed to run arbitrary programs, make it read-only for the account at the file-server or NTFS level.
- **`workspaceRoot` defaults to the host's `process.cwd()`**, not the Session's current directory. A Session that changed directory with `workdir` still resolves relative targets against the call's `workdir`, so per-call correctness holds, but a host started elsewhere needs the explicit config.

### Dev Note

The bundle patch registers the guard for each Agent in the profile.
