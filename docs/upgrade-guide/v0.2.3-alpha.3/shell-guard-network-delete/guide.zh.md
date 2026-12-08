---
kind: upgrade-guide
description: "Shell 守卫的命令例外不再放行受保护网络共享上的删除。"
---

# Shell 守卫的网络删除例外

[English](guide.md) | 中文

## 变更

上一版本中，命令匹配 `shell-guard` 的 `allowCommands` 设置时会跳过所有检查。启用 `protectNetworkPaths` 后，`network-path` 规则现在也会检查这些命令中的删除操作，包括 Git 删除和经包装命令调用的 Shell 删除。使用命令例外删除 UNC 共享或受保护盘符上的文件的 profile 会受到影响。

## 迁移

1. 在 profile 的 `cordis.patch.yml` 或部署覆盖层中移除专用于网络共享删除的 `allowCommands` 条目。保留仍用于本地操作的条目。
2. 将必要的共享清理交给管理员的维护流程。验证通过 Shell 删除共享上的测试文件时会返回 `network-path`，且文件仍存在。
