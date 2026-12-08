---
kind: upgrade-guide
description: The fork removes the pluginManager/repairBundle operation for offline plugin reinstallation.
---

# Offline plugin reinstallation

English | [中文](guide.zh.md)

## Change

The fork removes the `pluginManager/repairBundle` RPC and its exported `BundleRepairResult` and `BundleRepairProblem` types. Clients that called this operation can reinstall a plugin from a prepared local package through the Plugins page.

## Migration

1. Remove calls to `pluginManager/repairBundle` and imports of the repair result and problem types.
2. To reinstall a plugin, open Plugins, select the option to install from a folder or archive, and select the prepared bundle. Restart when the page requests it, then verify the plugin loads.
