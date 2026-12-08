---
kind: upgrade-guide
description: "Shell guard command exceptions can no longer permit deletion on a protected network share."
---

# Shell guard command exceptions for network deletion

English | [中文](guide.zh.md)

## Change

In the previous release, a shell command matching `shell-guard`'s `allowCommands` setting skipped all checks. The `network-path` rule now checks these commands for deletes, including Git and shell delete verbs invoked through a wrapper, whenever `protectNetworkPaths` is enabled. This affects profiles that used command exceptions to delete files on UNC shares or protected drive letters.

## Migration

1. In the profile's `cordis.patch.yml` or deployment overlay, remove `allowCommands` entries used solely for network-share deletion. Keep entries that still serve local operations.
2. Move required share cleanup to the administrator's maintenance workflow. Verify that a shell delete of a disposable share file returns `network-path` and the file remains in place.
