---
kind: upgrade-guide
description: 二开版本移除了用于离线重装插件的 pluginManager/repairBundle 操作。
---

# 重新安装离线插件

[English](guide.md) | 中文

## 变更

二开版本移除了 `pluginManager/repairBundle` RPC 及其导出的 `BundleRepairResult` 和 `BundleRepairProblem` 类型。此前调用此操作的客户端可以通过插件页使用准备好的本地包重新安装插件。

## 迁移

1. 移除对 `pluginManager/repairBundle` 的调用，以及对修复结果和问题类型的导入。
2. 要重装插件，请打开插件页，选择从文件夹或压缩包安装，然后选择准备好的插件包。根据页面提示重启并确认插件可以加载。
