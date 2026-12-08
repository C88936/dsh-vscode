# Upgrading the fork to DSH 0.2.3-alpha.2

Working record for the fork's upgrade from upstream `0.2.2-alpha.2` to `0.2.3-alpha.2`. It states the measured conflict surface, maps every breaking upstream change to the file that must change, and fixes the order of work and its verification. It is a plan of record, not a report of completed work.

## Measured baseline

The repository now carries real upstream history, so every number below is a Git diff rather than an estimate.

| Fact | Value |
|---|---|
| Upstream tag `up-0.2.2` | `f3803c96974ad4a94195fb97e5c637e9c2a3afe3` |
| Upstream tag `up-0.2.3` | `4b399c39a6d1479cd84ca591b4d7c88e24d38a96` |
| Fork baseline commit | `d8e0e5d3`, whose parent is `up-0.2.2` |
| Files in upstream 0.2.2 / 0.2.3 | 19,877 / 22,949 |
| Files in this fork | 20,186 |
| Fork delta against 0.2.2 | 465 files: 313 added, 134 modified, 14 type-changed, 4 deleted |
| Upstream delta 0.2.2 → 0.2.3 | 10,313 files, +559,588 / −166,729 |
| **Files changed on both sides** | **121** |

The 121 shared files are the potential conflict surface; the automatic merge resolved 71 of them and stopped on **50**.

A merge dry run produced 50 conflicts: 30 in `packages/client`, 7 in `packages/boot`, 2 each in `packages/subprocess`, `packages/llm` and `snapshots/sdk`, and one each in `packages/sandbox`, `apps/web`, `tsconfig.base.json`, `.gitignore`, `docs/config-catalog.md`, `docs/config-catalog.zh.md` and `docs/tool-catalog.md`. The dry run was aborted with `git merge --abort` so the working tree stays buildable until conflict resolution starts; re-running `git merge up-0.2.3` reproduces it exactly.

Largest upstream change groups: `packages/client` 1,747 files, `packages/experimental` 1,559, `snapshots/session` 865, `.agents/notes` 627, `apps/web` 448, `docs/upgrade-guide` 366, `apps/desktop` 271, `packages/connector` 244.

## Conflict surface by area

| Area | Files | What we changed there |
|---|---|---|
| `packages/client/ui-plugin-manager` | 12 | MCP tab, managed-server store, locales, page layout |
| `packages/client/ui-settings-models` | 15 | company provider form, onboarding suppression |
| `packages/client/ui-deliverables`, `ui-layout`, `ui-primitives`, `ui-sidebar`, `ui-theme`, `ui-workspace`, `modules`, `connection`, `ui-chat`, `ui-conversation` | 25 | right-pane removal, VS Code opening routes, theme tokens |
| `packages/boot/plugin-manager` | 11 | offline install policy, registry probe off, detail sources |
| `packages/boot/app-boot`, `plugin-market` | 3 | profile initialization, detail CDN sources |
| `packages/deliverables/workspace-changes` | 4 | VS Code changed-files recorder |
| `packages/subprocess/subprocess-local`, `sandbox-local` | 7 | Windows process and sandbox behavior |
| `packages/llm/llm-pi-ai`, `experimental/liveshare` | 3 | provider streaming, endpoint classification |
| Build and lock files (`pnpm-lock.yaml`, `pnpm-workspace.yaml`, `tsconfig.*`, `.gitignore`, `AGENTS.md`) | 6 | workspace scope, ignore rules, standing orders |
| Generated catalogues and snapshots (`docs/config-catalog*`, `docs/tool-catalog.md`, `docs/subsystems/client-modules*`, `snapshots/*`) | 12 | our added rows and fixtures |
| Tests and scripts (`apps/web/tests/*`, `scripts/*`, `apps/desktop/scripts/*`) | 6 | local e2e and gate adjustments |

## Resolution strategy by conflict class

| Class | Files | Strategy |
|---|---|---|
| Generated catalogues (`docs/config-catalog*`, `docs/tool-catalog.md`) | 3 | Take the upstream side, then regenerate with the merged tree and commit the result |
| READMEs and `README.i18n.yaml` | 7 | Take upstream prose, re-apply only our documented product differences |
| `tsconfig.base.json`, `.gitignore`, `pnpm-*` | 3 | Union: upstream structure plus our entries; regenerate the lockfile rather than merge it |
| `packages/boot/plugin-manager` sources | 4 | Upstream implementation plus our offline-policy config, which lives in `vscode.patch.yml` rather than the package |
| `packages/client/*` sources | 30 | Upstream structure, then re-apply the VS Code product cuts (right pane, opening routes, company provider form) |
| Test/snapshot files | 3 | Regenerate by running the owning suite after the code settles |

## Progress

| Step | State | Evidence |
|---|---|---|
| Git baseline with real upstream history | done | `d8e0e5d3` parented on `up-0.2.2` |
| Merge `up-0.2.3` | done | `6eb1d80`, 50 conflicts resolved, no markers left |
| Dependencies for the merged graph | done | `pnpm install` clean after removing five packages the release deleted from `apps/vscode/deploy` |
| Node runtime | done locally | v24.22.3 unpacked under `.tooling/`, `engines` satisfied |
| Host and client TypeScript aggregates | pass | `tsc -b tsconfig.host.json`, `tsc -b tsconfig.client.json` |
| `build:artifacts`, tests, VSIX, smokes | pass | 8/8 artifact gates (395 client artifacts); focused suites green apart from one fork spec and two Windows symlink cases; companion smoke binds a workspace on the packaged runtime; VSIX packaged |
| Memory plugin | mounted and verified | `@lixiangzhong/dsh-memory` registers `memory_add`, `memory_query`, `memory_status` and `memory_dream` in a boot probe of the packaged composition; `dsh-memory-palace` could not load |
| Model settings probe | fixed | the model list editor now drops an answer whose endpoint, protocol or key moved while the request was out; the settings suite is 168/168 |
| Native diff route | re-applied | openChangesReview opens a native diff when the carrier supports openDiff, and falls back to the sidebar tab |
| Publishing | ready to push | scrubbed tree committed at `.tmp/public-repo` (23,197 files, no internal tokens); needs a GitHub credential and the repository scope decision |

## Memory plugin: why the first choice did not load

`dsh-memory-palace` 1.8.6 declares `webServer` in its hard `inject` list and, in `lib/api.mjs`, calls `ctx.webServer.register(...)` to serve its own client API. The VS Code composition disables the HTTP server, so the plugin stayed pending; removing only the `inject` entry moved the failure to the actual call. Making it work would need a web-server shim or a deeper fork of a third-party package.

`@lixiangzhong/dsh-memory` 0.2.0 injects `tools`, `systemPrompt`, `workingDirectory`, `timer` and `llm` only — all present — and activates cleanly. It keeps a project-level `.memory/MEMORY.md` index in the prompt with `memory_add`, `memory_query`, `memory_status` and `memory_dream`. Trade-off: no settings card UI, because the package ships no client half.

<br>

## Product behavior dropped with the merge

- The plugin-manager MCP tab and its store plumbing: upstream ships `dsh-mcp-manager`, `dsh-mcp-account` and connector accounts instead.
- The plugin repair flow (`repair`, `pendingRestart`, `RepairOutcome`) and its presentation: upstream replaced that store surface.
- The deliverables native-diff route (`reviewInPage`, `openNativeDiff`): the component API changed; VS Code diff opening needs re-attachment.
- The narrow-pane sidebar tuning (238 px default, centered sidebar): upstream replaced it with a 280 px default and a drawer breakpoint.
- The models settings global injection for `credentialOnboarding` and `deploymentOwnedRoute`: upstream delivers volatile config through `SyncedConfig`. The deployment-owned hint itself survives in `ModelsSection`/`ProviderEditor` and disables the model rows.

<br>

## Breaking changes mapped to this fork

| Upstream change | Land here | Action | Verification |
|---|---|---|---|
| Node ≥ 24.22.3 | `apps/vscode/runtime/node.exe`, `scripts/prepare-standalone-runtime.mjs` | Replace the bundled Node before staging a runtime | companion boot smoke |
| Cordis 4.0.0-rc.12, Loader/Include | `vendor/`, `apps/vscode/src/host/boot.ts`, `src/companion/main.ts` | Take upstream vendored code; re-check the boot API calls | host build, boot smoke |
| `working_directory` removed | `apps/vscode/scripts/turn-smoke.ts:46`, `apps/vscode/deploy/package.json`, `deploy/encoded-source` | Drop the row and the fixture tool name | turn smoke |
| Session status moved to `dsh-client-ui-session-status` | client packages we touched | Add the package and its `inject` entry | client build, UI walkthrough |
| Client bundle layout, CSS Modules naming, styles installed at mount | all 12 `ui-plugin-manager` files and the other touched `ui-*` packages | Re-apply our product edits onto the new layout | client build, UI walkthrough |
| Official `dsh-mcp-manager` and `mcp-account` | `apps/vscode/src/host/managed-mcp.ts`, `managed-extensions.ts`, plugin page MCP tab | Delete our hand-written server store and routes; mount the official manager; keep only VS Code credential and restart glue | MCP add/edit/enable/disable/remove acceptance |
| Tool failures carry structured names and codes | our error branches and their tests | Adopt the new codes | unit tests |
| Python PTC removed | none found in the fork | Confirm by grep after merge | typecheck |
| `/office` unifies Office commands | `apps/vscode/src/host/office.ts`, `apps/vscode/profile/skills` | Re-point `assetRoot` at the unified skill assets | office smoke |
| Model, search and fetch use `ctx.deepseekAuth` | `apps/vscode/src/host/provider.ts`, `webview/main.ts` | Re-check route injection | provider smoke |
| `list_agents` returns `agents` | none found in the fork | Confirm by grep after merge | typecheck |
| Experimental SQLite session backend | none | Optional later | — |
| Plugin market accepts Git repositories | internal GitLab as plugin source | Evaluate after the upgrade lands | plugin page walkthrough |

## Order of work

1. **Baseline** — done: upstream tags fetched, fork commit parented on `up-0.2.2`, `pre-git-baseline` tag kept.
2. **Merge** — `git merge up-0.2.3`; resolve the 121 shared files, preferring upstream structure and re-applying only deliberate product changes.
3. **Dependencies** — regenerate `pnpm-lock.yaml` against the merged workspace, bump the bundled Node, re-install.
4. **Host layer** — repair `apps/vscode/src/host` and `src/companion` against the Cordis 4 and session-cwd changes.
5. **Product layer** — replace the hand-written MCP manager with the official package; re-apply the Skills page.
6. **Client layer** — port the touched `ui-*` packages onto the new bundle layout.
7. **Gates** — `typecheck`, `lint`, `test`, `build:artifacts`, `build:check`, then package the VSIX and run `companion-smoke`, `transport-smoke`, `turn-smoke`.
8. **Acceptance** — real VS Code: session, turn, tool, approval, restart recovery, MCP CRUD.
9. **Memory** — mount `@lixiangzhong/dsh-memory` and verify a `.memory/MEMORY.md` write and a later recall.
10. **Publish** — scrub internal identifiers, then push the MIT repository.

## Memory plugin decision

`@lixiangzhong/dsh-memory` 0.2.0 is mounted as the `dsh-memory` row: project-level `.memory/MEMORY.md` index in the prompt, `memory_add`, `memory_query`, `memory_status` and `memory_dream`, no HTTP server requirement, no client half. The runtime pins it as an ordinary dependency and the row name is the package name.

Before production use, read the plugin source: it runs with host privileges. Its write path is ordinary files under `.memory/`, so an internal review can diff exactly what it persists.

`dsh-memory-palace` stays the fallback if a settings card is required later; it needs either an HTTP server in the composition or a fork of its `lib/api.mjs` route registration.
## Risks

- The merge is mechanical for 10,192 files but judgement-heavy for the 121 shared ones; a wrong resolution can silently drop a product decision that no gate detects.
- `pnpm-lock.yaml` is itself a shared file; regenerate rather than merge it, and confirm the offline store can satisfy the new graph.
- The upstream delta is large enough that new packages and new gate checks can fail for reasons unrelated to our patches.
- Third-party memory plugin code is unreviewed until someone reads it.

## Rollback

`pre-git-baseline` names the pre-merge tree. If the upgrade fails after landing, reset to `pre-git-baseline` and rebuild the VSIX; user profiles and sessions live outside the repository and are unaffected.
