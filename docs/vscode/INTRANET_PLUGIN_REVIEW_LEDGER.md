# Intranet plugin integration review ledger

## Fixed 61-entry scenario review: 2026-11-17

Closed the user's requested recheck of these 61 cutoff entries by VS Code usage paths. See [VSCODE_61_SCENARIO_REVIEW.md](VSCODE_61_SCENARIO_REVIEW.md) for all 61 rows and the exact review level. Source critical branches, relevant test contracts/fixtures/assertions, locale messages and layout constraints were assessed; this is not a full-line-reading upgrade. Historical full-reading counts stay 208 read / 43 partial / 18 pending (269 tracked), but those historical counters are not a new work queue for this closed scenario pass. Ignore later updates as requested.

New confirmed findings: C24 (user-owned custom routes incorrectly locked; one actual component reproduction with three failed assertions) and C25 (Request object metadata/cancellation dropped; actual extracted-function probe). Evidence and retained issues are in the scenario report. No implementation fix; task-one Office acceptance stays closed. Temporary package test was removed; reproduction fixture/logs remain under .tmp.

## Initial test cutoff and completion

User direction: finish initial tests and ignore later updated files. The initial pass is closed with failures recorded. Historical read/partial/pending states below describe manual-reading depth, not an outstanding initial-test queue. All 61 incomplete entries received automated syntax/import/encoding scanning; none gains full-reading credit from that scan. Current manual totals remain 269 files: 208 read, 43 partial, 18 pending. See the owner report for 1,158 passing tests, 23 failures, three skips and a passing extension typecheck. Later fixes and changed-file reviews are user-owned.


Status: incremental research, 2026-11-16 (Asia/Shanghai). Owner report: [INTRANET_PLUGIN_ECOSYSTEM_REVIEW.md](INTRANET_PLUGIN_ECOSYSTEM_REVIEW.md). This ledger records review only; separate C1–C20 implementation authorization and progress are recorded in the handoff. This ledger makes incomplete coverage explicit; earlier focused excerpts do not count as full-file review.

## Scope and states

Primary scope: VS Code source/scripts; DSH plugin-manager and plugin-market source; their client plugins; index/detail utilities; host plugin inventory. Add supporting resolver, boot, configuration, runtime manifest, transport, test and fixture files when following dependencies. Generated lib/runtime/node_modules copies are artifact evidence, not substitutes for source review. Vendor and unrelated DSH features are not a generic review target. If the user intends a whole-repository review beyond workstream four, that is a separate scope; do not silently claim it complete here.

States: `read` means the complete file was read for this workstream; `partial` means relevant excerpts were inspected; `pending` means not yet fully inspected. SHA-256 identifies the file observed when recording this batch, not a Git revision or a committed baseline. Compare hashes on continuation; code can change while this discussion remains active. A matching hash does not turn source review into runtime validation.

## Batch one and two

Read complete VS Code boot, extension and local-plugin adapter; runtime preparation; public registry-probe Host; ProfileContext; registry planning; official install targets; bundle detail reader; index URL validation; plugin-operation diagnostics and optional-index overlay. Relevant host lifecycle and client/manager/market/transport excerpts remain partial. Findings C1-C6 and their methods are recorded in the owner report. No code fixes or product tests ran.

The workspace has changed since the earlier research: a dedicated runtime deploy manifest and pruning are now present. Preserve those changes and reassess old assumptions. Do not restore the old Python closure or add the CLI back simply because the earlier report discussed it.

Next batch: inspect plugin-manager index.ts and operations.ts completely, then manager-store.ts and its presentation/controller paths, tracing restart, removal, recovery and configuration ownership. Follow with market source/details and the client binary/asset bridge. Add owner tests to the inventory as their corresponding behavior is traced.

Additional helper batch: fully read build-approval.ts, failure.ts, install-failure.ts, versions.ts, git-transport.ts, github-connection.ts, run-tree.ts and patch.ts. Their existing mechanisms are retained; the review found no established integration need to replace them. Caller-level Windows cancellation/restoration remains pending. The inventory below includes source, relevant tests and supporting files; it is larger than the 106-file primary source/style inventory.

## Current batch: C5, plugin delivery and replacement providers

Traced no-HMR lifecycle result creation, client applied/settleInstall mapping, the notice and install-dialog rendering, and the existing extension restart command. C5 is now specifically the absence of a persistent actionable host-restart connection, not missing backend status. Read settings/configEditor paths to distinguish live volatile-field updates from installation/activation changes. Fully read the small presentation, refresh-toast, config-ledger and install-spec files; large controller/page/manager files remain partial until all sections have been reviewed.

C6 is corrected in the owner report: internal delivery of the main VSIX requires no npm service. The extra requirement is complete local plugin preparation/import for self-developed/downloaded bundles, with registry services optional. Added compaction provider and configuration-source files to the supporting inventory for the user's replacement-plugin requirement.

New C7 is reproduced using temporary files: dropUnavailableBundles removes the saved selection of an unavailable user bundle while leaving its dependency declared. No real profile was accessed. A separate in-memory probe of the existing patch composer verified a replacement bundle's disabling of the base compaction row and composition restoration when that layer is absent. No compaction or memory implementation was loaded or written. The required replacement workflow and proposed remediation are in the owner report.

File hashes are refreshed for this batch. Any previously read file whose content changed is downgraded to partial until it is fully re-read; preserve unrelated changes by other work. Large remaining paths include manager index/operations, manager-store and PluginManagerPage; do not claim those completely reviewed from line searches.

## File inventory

Inventory is populated below from current files. The maintained findings remain in the owner report.

## Current batch: multiple VS Code windows

Followed per-host child ownership, shared globalStorage paths, generated overlays, shared DSH_HOME, workspace-domain storage and session write leases. Findings C8-C10 in the owner report distinguish launch-file collision, shared JSON stale-snapshot overwrite, and cross-window plugin state/maintenance. Fully read host/env, JSON backend index/single-unit/atomic and SessionWriteLease; the larger lifecycle, workspace, persistence and manager paths remain partial. Inspected operations.ts registry/command tail and no-HMR removal/change coordination without upgrading the entire file to read.

The disposable built-backend probe opened two independent JSON backend instances at one temporary root and reproduced loss of the first instance's record after the second published its stale snapshot. An initial invalid fixture name was rejected before the corrected run. Both temporary directories were removed; no real profile, Session or workspace was touched. This is not a two-window VS Code GUI pass or a native session-lock test. The source now narrows C7 cleanup to retired bundles, observed but not retested here. No product implementation or automation changes occurred.

Next unread work: finish manager operations.ts rollback/cancellation and manager index.ts; trace SessionAlreadyOwnedError from persistence through session-controller/API/client presentation; inspect workspace storage consumer refresh and plugin-manager peer lifecycle before selecting a shared-data design. A file watcher, SQLite swap or write-only mutex alone must not be assumed to synchronize cached state. Keep earlier asset/detail/local-install and replacement-provider follow-ups in scope.

## Current batch: installation recovery, writer contention and detail images

Completed operations.ts and its process-fixture file, the detail response/types/exports, bundle detail controller/presentation, market index parser and installation-input sanitizer. Inspected manager install/cancel/update/restore methods and client cancellation/unknown-result handling; their large owning files remain partial. Traced SessionAlreadyOwnedError to session/writer-held and existing localized input/model-selection notices. Do not invent a missing error presentation or replacement cancellation manager.

Ran `node node_modules/vitest/vitest.mjs run packages/boot/plugin-manager/tests/operations.spec.ts packages/boot/plugin-manager/tests/run-tree.spec.ts`: 2 files and 85 tests passed. operations-process.spec.ts was read, not run; three descendant cases explicitly skip Windows. An isolated source-level image-response probe reproduced byte corruption and lost headers through the current text-only Fetch reconstruction. No HTTP server, installed GUI, real plugin/profile mutation or actual Windows package tree cancellation was exercised. C11 qualifies failure recovery rather than requiring a universal rollback rewrite; C12 gives the confirmed detail-image transport change method.

Remaining review is substantial. The original 106-file primary scope is supplemented with related tests and supporting sources as dependencies are followed. Current counts describe this workstream's inventory, not all DSH source and not a product completion score. Nine files moved to fully read in this batch; seven supporting files were added as partial. Source files changing in another conversation retain their changes and refreshed identities.

| Area | Fully read | Partial | Pending |
| --- | ---: | ---: | ---: |
| VS Code source, scripts and tests | 13 | 10 | 33 |
| Plugin-manager Host and tests | 16 | 2 | 17 |
| Plugin-manager client and tests | 7 | 5 | 16 |
| Plugin market and index | 3 | 5 | 35 |
| Shared plugin-detail utilities | 5 | 0 | 2 |
| Supporting services, transports and fixtures | 10 | 33 | 6 |

Next review batches: finish manager index and client manager-store/page; qualify failed no-HMR replacement repair and Windows installer shutdown; finish detail file sources/market icon and transport consumers; follow shared workspace state and peer plugin coordination; then consolidate prepared-plugin/replacement-provider acceptance against the installed VSIX. Record unresolved decisions separately from confirmed code changes. Do not estimate readiness from file count or start an implementation/automation task from these review instructions.

Immediate continuation: user requested ten-minute scheduling and immediate execution. The automation tool documents an hourly minimum; no unsupported update was attempted and the hourly task remains unchanged. This foreground review immediately completed plugin-detail files.ts/document.ts. C13 records the independent public-CDN detail path and local-first intranet handling. No product code changed.

Ran `node node_modules/vitest/vitest.mjs run packages/util/plugin-detail/tests/document.spec.ts packages/util/plugin-detail/tests/files.spec.ts`: 12 tests passed, one fixture failed at Windows symlink creation with EPERM before safety assertions. No privilege escalation or altered test was attempted. All inventory fingerprints matched before this documentation update. Next work remains the large manager/client files and market resources; repository fallback paths are still partial.

Continuation 2026-11-17 (Asia/Shanghai): completed plugin-manager index.ts across this and earlier batches, covering inventory/protection, inspection, registry planning, version lookup/update, installation/cancellation/removal, configuration, diagnostics and teardown. The unchanged file fingerprint matches the earlier portions. C14 records the distinction between registry-only version updates, same-name directory inspection refusal, and a possible no-HMR archive replacement via the existing installer. No blanket local-update failure or new installer is justified. The large client manager-store/page and market paths remain partial/pending.

Ran `node node_modules/vitest/vitest.mjs run packages/boot/plugin-manager/tests/manager.spec.ts -t 'refuses to list versions of a package not installed from a registry|recognizes a repeated installation without HMR|installs over the running version without HMR'`: 3 passed, 159 filtered/skipped. No actual archive upgrade, product code, user data or automation was changed. All 205 source/test/support fingerprints matched before this documentation update. Next: complete the client controller and qualify file-based replacement/repair and market resource handling without resuming the shelved upstream/main-VSIX update project.

Company-use batch 2026-11-17: completed the ten-file VS Code provider/activation batch (manifest, overlay, provider/settings/env, extension, host, provider tests, smoke and mock scripts). Env and extension were rechecked. Also completed diagnostics and three small Models onboarding entry/config files. Supporting account/auth/model-readiness sources remain partial. C15-C17 and the company-use scenario/evidence matrix record the findings; an official-account removal must preserve generic credentials/authorization and reusable model settings.

Ran provider/env unit tests from apps/vscode: 2 files, 8 passed. The declared tsx provider smoke failed at uv_os_get_passwd ENOMEM before the script or endpoint ran. No company API or GUI pass is claimed. The hourly task prompt now requires batches of about ten related files, prioritizing partial-file completion and company API usage; cadence is unchanged. Preserve concurrent source edits. Next batch should complete the partial account/Models/auth/config sources and qualify active configuration, credential precedence, model limits, errors and stop; earlier plugin/multi-window work remains in scope.

Standing review instruction 2026-11-17: each future round targets 30 related files, prioritizes closing partial reviews, and evaluates actual company use inside VS Code. This supersedes earlier ten-file targets. Model setup must discover the company API's models and offer selection; reuse existing discovery/Models operations and infer missing scenarios from the objective. The hourly automation prompt was updated successfully without changing cadence. This requirements turn inspected discovery/operations excerpts only; it is not a completed 30-file round. No tests or product changes ran. Two supporting partial sources are identified below for the next round.

Code-first functional clarification: include settings, feature usage and plugin import; trace entry/service/persistence/effective configuration/lifecycle/failure rather than waiting for a generic GUI pass. Completed the already-partial config-editor source and the small Models schema-operations helper. Rechecked the already-read local-plugin adapter without treating its raw mount as a complete bundle importer. C19 records the company setting ownership conflict, reproduced through the existing composer with source-generated launch patches entirely in memory. No real profile, model call or product code changed. The hourly task prompt now includes this code-first coverage and retains the 30-file target. This clarification/probe turn is not a completed 30-file batch.

Snapshot totals: 218 files; 54 read, 55 partial, 109 pending. Primary code roots and supporting/test inventory are distinct; this is an evolving scope, not an exhaustive repository list.

| File | State | Lines | SHA-256 |
| --- | --- | ---: | --- |
| `apps/desktop-host/src/cli.ts` | partial | 36 | `135981854182762fdf680fcbf0fecbaa8e109f10c30d5b7e4a48f72b5ad3f235` |
| `apps/desktop-host/src/index.ts` | partial | 158 | `514f5ead12dbe398ddd5de4f4e59721b332ae4e845c590d63a676a99fbe2e4b1` |
| `apps/vscode/deploy/package.json` | read | 183 | `23fc3e0895419e701cce5db57e7ae6813d9f45d7dd012eca09ed477f7e9f6c7c` |
| `apps/vscode/package.json` | read | 202 | `7542e9089fbbae0f71aa165e4ba11f2040acf512fda496b17be30675925f97ba` |
| `apps/vscode/profile/vscode.patch.yml` | partial | 63 | `1aacd45c8ef2900d5616dfcef5050bc01cc66b415832146b6cef16f10e3d8290` |
| `apps/vscode/scripts/boot-smoke.ts` | read | 42 | `eacb9cf497b60d228940e7dfb3a814574e91d5b2840985580f18301af6e26974` |
| `apps/vscode/scripts/bridge-upload-smoke.ts` | read | 88 | `fc580fcaad3f6452fdfcc9960ce05642a84f595c8505164ef8f66d283a1e3669` |
| `apps/vscode/scripts/check-utf8.cjs` | read | 15 | `3ecf7e673c1a633cdb5671903f39d12b6799f2fde8b7089845ef6a8a3b236c39` |
| `apps/vscode/scripts/companion-smoke.mjs` | read | 213 | `cd62ad659c4c03dcf9ac996a7c84057975fca233fc9905598c03ce7e4832526b` |
| `apps/vscode/scripts/mock-openai.mjs` | read | 39 | `958f32dd86c4995b3e6c0c3e6600523a7ad551dc19160cb6cb603a7cfc22dd01` |
| `apps/vscode/scripts/office-smoke.ts` | pending | 75 | `1575ebcb8f83ae5f920a85290fb37c39ccbef983432ff7877ceacf61cf79a4d8` |
| `apps/vscode/scripts/openai-provider-smoke.ts` | read | 121 | `a1e5952e4f33e03c24e0ff3d78f05b0c3e7d236aaa30004e44d011d9a3c0e1c2` |
| `apps/vscode/scripts/package-release.mjs` | partial | 154 | `e0750a4e3b61c634fd259c4e19f0c367b5a747b74b1385465c038fdeae991f4c` |
| `apps/vscode/scripts/package-vsix.mjs` | partial | 357 | `d65f2ee535747447e9df8d05f17c801aa3d37e94a907d0f706172d59b999d8b0` |
| `apps/vscode/scripts/plugin-smoke.ts` | read | 60 | `8cdefa9ea8e83a963128ddc25acc43c2b628bf597eaf4f948879bee37ec46160` |
| `apps/vscode/scripts/prepare-runtime.mjs` | read | 192 | `2c430403c1c9ef53847c93f1f70701768cd05f457e40e3083a789f584f8533a6` |
| `apps/vscode/scripts/prepare-standalone-runtime.mjs` | partial | 336 | `d8a4ff556b257d1f22bb904f1b7002f6bfac033e0a9e2eed014d959469c01bd2` |
| `apps/vscode/scripts/runtime-layout.mjs` | read | 342 | `000097eb4e93b1eeb28b1e5565b034e0fe576e11e6fc0f31020e7c28a2b71671` |
| `apps/vscode/scripts/sandbox-smoke.mjs` | read | 91 | `0df9d988e138eec26d0462286799671a59d499595743bb008f4fad553bc7a51b` |
| `apps/vscode/scripts/sandbox-smoke.ts` | pending | 64 | `48fa157575142a5a57c8a01bcbcdd6e450e7313f1720297e9acdbb978d07fe9a` |
| `apps/vscode/scripts/secret-smoke.ts` | read | 84 | `daa43897995a7b194d9090dabaf71fcb334970660c4b4dc4acb4a2e8ef22a037` |
| `apps/vscode/scripts/shell-provider-smoke.ts` | read | 86 | `a3ca279bb5318ad47321b4a091fe47f93a88eb56db4de93940392ad5075653a3` |
| `apps/vscode/scripts/shell-smoke.ts` | read | 70 | `b2265b09e475e01e502c4b9ea69232104eb7fd5af3887dafd2381f482922a8f9` |
| `apps/vscode/scripts/transport-smoke.mjs` | read | 131 | `b0fc669ec376b76c1a7b3a8f360e99610e8058e0930ea0fb7ff2608e76db4783` |
| `apps/vscode/scripts/turn-smoke.ts` | pending | 119 | `51db16bf609ba464fe97bada6eb7ca006e61b9eca9e623da456ac321b2923211` |
| `apps/vscode/scripts/workspace-smoke.ts` | read | 64 | `0b982a6f37b8c30b3f020d24b2974c6aeba7fc61acb61c9e6bc2e7c7637bacd3` |
| `apps/vscode/scripts/zip.mjs` | read | 117 | `ecc50699eba911b54e54eafc59b716fbba678bc86728e4c7e9fbde146bf54398` |
| `apps/vscode/src/companion/main.ts` | read | 361 | `aeab7de3ecd84a5a2e031e9a6e9cebccf7e4a0bc6f0aee1b23d0fa42942d8a59` |
| `apps/vscode/src/extension.ts` | read | 252 | `aa1aef3c6b73008d1d867b25b789117a0d52c8374e6d94e203cbe0428171259d` |
| `apps/vscode/src/host/boot.ts` | read | 480 | `4069fac59f5bc5d41dac0b8114f53d938abbf70303f0fa5045ce7dbf52cde8b8` |
| `apps/vscode/src/host/bridge.ts` | partial | 633 | `14500e735f359235a74369598f370319613e70b2824c1d441b520a6f26c896f4` |
| `apps/vscode/src/host/companion-bridge.ts` | partial | 380 | `29e8294d3e9edc0ec05a3f240fa6d670d2e5a4a4e6ddce8d73cd61cf0a0956a8` |
| `apps/vscode/src/host/compat.ts` | read | 36 | `c7b01fe4240931ff8000bb573488454341c5f97018db31be768ac70ea803cbc7` |
| `apps/vscode/src/host/diagnostics.ts` | read | 91 | `2bdbadc8a3615410da7fea062f92e948995e4f03799ecb92a59bd958413eb7ce` |
| `apps/vscode/src/host/editor.ts` | read | 57 | `3f7da93016a41a982145f0ee56cd45436532ea91a509210141307c93c1e18f29` |
| `apps/vscode/src/host/env.ts` | read | 42 | `2aa5e16736695e438cbb6439c9ecc2e71533b0289b18827ebef1dc181083517f` |
| `apps/vscode/src/host/host.ts` | read | 746 | `a961405bf963aafc37325199ca14d242bb2e3728c0a508a77c484216bac5e859` |
| `apps/vscode/src/host/office.ts` | pending | 149 | `50bdd38f6debd5aac376bad268f7bb19b4b2aaed94a6d994a4c71f35894df702` |
| `apps/vscode/src/host/plugins.ts` | read | 181 | `3c7af47411a6b46599b5a09f9070dd0d4362ff51953d65edcfbc0ef96e90e1f0` |
| `apps/vscode/src/host/provider.ts` | read | 95 | `7f6e1eeb90c882c8cd622408681e0f0c0a51fa781bcac0364aca94c87e5da2bf` |
| `apps/vscode/src/host/settings.ts` | read | 139 | `d483c8f8fd62436494ceb05060dd3877d45bb26988f28820752febd568e82d2a` |
| `apps/vscode/src/host/terminal.ts` | read | 203 | `3c7aeb0f9f48a7e7acec3ddff8af5c8b808b6a817ff9c6b03420d45c324c46f0` |
| `apps/vscode/src/provider/editor-provider.ts` | read | 51 | `fe3984b285fc6a5a3184aa9139594f1c23a9b007ec7a859eae46bc4e98c921f8` |
| `apps/vscode/src/provider/terminal-provider.ts` | read | 192 | `5d2816403dd0f9a0cba7efbd0e027d697bfa3108db3adfbc7b3a2b0349b012eb` |
| `apps/vscode/src/view/chat-view.ts` | read | 357 | `a8b849c21688292b102c1316c133711cd7fa577f9c724183ee290eb1b9f1f6a9` |
| `apps/vscode/src/webview/main.ts` | partial | 822 | `243c884e4125f45294eed801d95e9883aaf5b171727f641077c60a8c318c26f1` |
| `apps/vscode/tests/boot.spec.ts` | read | 226 | `8bf571eb5c7f4efbae787ccf915fc7cb287b3004b77c4ea2a8dd114ae1bca997` |
| `apps/vscode/tests/bridge.spec.ts` | read | 143 | `cc9c6a0331f83a1d6b03af62140962534933d5be76de758ff694de20896e5360` |
| `apps/vscode/tests/compat.spec.ts` | read | 29 | `43b67afbd739603a36483b2a65d467a6e683cbca9cd8b4a51196bccafd74c20c` |
| `apps/vscode/tests/diagnostics.spec.ts` | read | 133 | `8db5703f3086ac56644b27ca44415f98247935f04fc402c4e90e33ee0162ca7f` |
| `apps/vscode/tests/env.spec.ts` | read | 19 | `884f79d009cdc022fe1a6647ff9dd6e8b4f4628fba564bb82adcc54db67e5c01` |
| `apps/vscode/tests/host-lifecycle.spec.ts` | read | 93 | `999b4b160797f4b1f0066a3138c6414356dec540b0a4f3246c18977c9e55702f` |
| `apps/vscode/tests/host-mode.spec.ts` | read | 30 | `c1cf56aa07a049d84700f0f59ef8beee8575f52cdff401bf500e2d820a12f9d4` |
| `apps/vscode/tests/office.spec.ts` | pending | 107 | `9fbbf0f471615d652594abd195239a38d3e1fe667145811f287b5a9bab614768` |
| `apps/vscode/tests/plugins.spec.ts` | read | 167 | `90aeff4ffafaa4f31e94959bcebf6238233945e4bce2b811b1631ab9c59e6aef` |
| `apps/vscode/tests/provider.spec.ts` | read | 76 | `15f765fb9320b00cb09845d428b1ea7ea572afe99d61c782fb397f971559b9af` |
| `apps/vscode/tests/runtime-layout.spec.ts` | read | 142 | `3c4b8f41b84aa148480a266042a32accdbfe6a2286c6ff8d115fe7902c12acbc` |
| `apps/vscode/tests/terminal.spec.ts` | read | 24 | `99d829626d4fa23f1b7cd52ddd49dfd6b66c3202b6a82676b475222f8925c426` |
| `packages/boot/app-boot/src/plugin-compatibility.ts` | read | 117 | `3aaddccc788734dbcea920f078ae7f8209f57b3330e8431d2f4a5936cf65558f` |
| `packages/boot/app-boot/src/profile-context.ts` | read | 85 | `67b749c28496e903d00fb843b772703b6b9bb2b5faf8b8838d8d982ebd7e89b1` |
| `packages/boot/app-boot/src/profile-plugins.ts` | read | 133 | `ad589b959d2693474782cf87f5a340d3363833e066e2318a3e0b6150d63b230f` |
| `packages/boot/app-boot/src/profile.ts` | partial | 762 | `a7ad9cc9ae18bbdf6f01255c0ab29f6edcd4385cb2a7421ddeed29c47160a530` |
| `packages/boot/config-editor/src/index.ts` | read | 156 | `fcf65a78ac251cc23b3dc361d52a6d5e102593382510dd6adfda4594e996da90` |
| `packages/boot/plugin-manager/src/build-approval.ts` | read | 96 | `4365c31aad4f31495daa88ec1de9741cd9019fcab5bea39235d56fd086a7a35b` |
| `packages/boot/plugin-manager/src/bundle-detail.ts` | read | 120 | `1758b8146d80bd8fc2fd827323a7a2d0d158e183378bdd62b8099ba3e5829ebf` |
| `packages/boot/plugin-manager/src/diagnostic.ts` | read | 85 | `9c0d71193caea6d68de6e26736c1f8b4e6a79c087e1c7e3b026e11f5784367b8` |
| `packages/boot/plugin-manager/src/failure.ts` | read | 29 | `be844c9f33d599510f47c6e40bff6f8fe01bd9aab8a89c12da381f5d5775f32a` |
| `packages/boot/plugin-manager/src/git-transport.ts` | read | 72 | `5cef5a076283395ae771f5cf5d651c952e40428b3d8e74f7043c44d358937f62` |
| `packages/boot/plugin-manager/src/github-connection.ts` | read | 68 | `b3ac3f2a13feee34b6abd3c72753f077823ed0131ebb0d2ba451bd57865a280f` |
| `packages/boot/plugin-manager/src/index.ts` | read | 1375 | `a981aebd75eaf19896b9a76f2b2e529858d7239c1fa54a4031bc8c84a9c164bf` |
| `packages/boot/plugin-manager/src/install-failure.ts` | read | 44 | `f1c20b0876183003b54f0e3ad71f6c0007f0fae3edccbb8189eaf48f782bc189` |
| `packages/boot/plugin-manager/src/install-spec.ts` | read | 123 | `2a0ad0179bf8475096b002b942195163cdee5b1fd70370114458eba9537709c1` |
| `packages/boot/plugin-manager/src/official-install-target.ts` | read | 58 | `d47c42c4b6b4370173177ff5da9175a1e0c8712693628c9aa5af2cf9d040873b` |
| `packages/boot/plugin-manager/src/operations.ts` | read | 661 | `db8cf314042c1e5cee5452ca90a1d3d55f4dfd41287bec1a36a176376c4fb4ed` |
| `packages/boot/plugin-manager/src/patch.ts` | read | 78 | `4f9c6a2c0245bbc892a5b51ddf0c51c87b5f9837e5c82746060421c4f569001a` |
| `packages/boot/plugin-manager/src/registry.ts` | read | 98 | `0a653419b34607bffc5b758549abad6c030077568417a9169ba7ccfadb03a7c9` |
| `packages/boot/plugin-manager/src/run-tree.ts` | read | 77 | `d3da95db5f30882ed1a7dfb499de7b35cb9fd71eb137fc2384ebc2a5d18c38cd` |
| `packages/boot/plugin-manager/src/tools.ts` | read | 163 | `067d6e2d9f226c09fe70937d0c45343e606339d709594812a01d1d21c3bc967c` |
| `packages/boot/plugin-manager/src/types.ts` | read | 467 | `c82845991f5202cacd4480433771e4f3a0f821b96fedb21cd25ca9d6f7359484` |
| `packages/boot/plugin-manager/src/versions.ts` | read | 80 | `ffde36514263fcadd370e9e2d783143f7dc5101752703f19d81187511a1360d5` |
| `packages/boot/plugin-manager/tests/build-approval.spec.ts` | read | 144 | `8dc519218beb8dbca6fda160ca7720da11602b2cf095d021fbc4f031df513546` |
| `packages/boot/plugin-manager/tests/bundle-detail.spec.ts` | read | 192 | `84ea62705f34b1b0fbad2f3f8bc230e531c71b25c2de6f51a4d788566d86ae87` |
| `packages/boot/plugin-manager/tests/diagnostic.spec.ts` | read | 34 | `fc875c93b74b2da26ca70fa1e8b5b6dbf903ce25953f697a673ed49c5d881e39` |
| `packages/boot/plugin-manager/tests/git-environment.ts` | read | 28 | `bbc2495ec435fd75a50af061ba7b5cc6f4be5e1af29a624705dc32f69b5f596c` |
| `packages/boot/plugin-manager/tests/git-transport.spec.ts` | read | 153 | `05d2078996cb7877e4f2a48ea2bf03e0dfb17ee1694ecfa179a65eb90648aa64` |
| `packages/boot/plugin-manager/tests/github-connection.spec.ts` | read | 189 | `6eafcf85ab0eb7931f83f4ac4b8da8bf6c9a16b26cbb014f117f588d04baa299` |
| `packages/boot/plugin-manager/tests/install-spec.spec.ts` | read | 84 | `d06ef3e94aa94a187776875bd416a3f5b3ee699d7d9d3135e6e19793686ee7c3` |
| `packages/boot/plugin-manager/tests/manager.spec.ts` | pending | 2396 | `d6c27d5f740df6dc7f603ae2c55f5e52d9dede55e48680aa75b6698150e1ba95` |
| `packages/boot/plugin-manager/tests/official-install-target.spec.ts` | read | 100 | `fe8f127eab888369f1fad0c423d709729c260314e2765124e81fd2c5c2761622` |
| `packages/boot/plugin-manager/tests/operation-logs.spec.ts` | read | 48 | `866380525778587ae5e1854f1ae4326feee7e6116bee89b25e059f928a5c92b4` |
| `packages/boot/plugin-manager/tests/operations-process.spec.ts` | read | 162 | `56a84e07f1f6369dc05b2a59be718238fd489998495afd9a23a3c76997a9b746` |
| `packages/boot/plugin-manager/tests/operations.spec.ts` | pending | 1011 | `bcabdd5eb6c4279eddb5666374bafff9da98510d093fbb0c3930e13a28241613` |
| `packages/boot/plugin-manager/tests/package-reload.spec.ts` | pending | 652 | `307a98f531f971b37e6c519e626ddc7b7b4c1f4b319f2b7f3945d25988bb9876` |
| `packages/boot/plugin-manager/tests/patch.spec.ts` | read | 162 | `0e33f0023af7fc1de6adbd7f922642c6ace5899596b907d75e986b7ec6bf9dfd` |
| `packages/boot/plugin-manager/tests/registry.spec.ts` | read | 117 | `aeb0b1843b587f9173e5e8d80c5e7275b079c1f063159bfc5607a308a3d4ce03` |
| `packages/boot/plugin-manager/tests/run-tree.spec.ts` | read | 47 | `3751960bd33d044ba84e0f2b6baeb309670f4cf0fb09205de8545b3c1f4de5e5` |
| `packages/boot/plugin-manager/tests/tools.spec.ts` | pending | 311 | `86357c0a71a69936d3901d4e7ee66b0d76ef1b8a609eef0fb264dc172910eead` |
| `packages/boot/plugin-manager/tests/versions.spec.ts` | read | 20 | `18a6a07f8b241b6e4a18cabbd9f9f2fe7b6de39d8b988ff354c423bb2f80298a` |
| `packages/boot/plugin-market/src/detail-files.ts` | read | 79 | `04a39dcc3867551473cc8f54f6fa941d4b34e99b36b331ad469e088910acfa67` |
| `packages/boot/plugin-market/src/detail.ts` | read | 221 | `d184e6c6eca2c478083db21cc2dd0ab3d748bbc9881537e38968b66e4536ccaf` |
| `packages/boot/plugin-market/src/index-url.ts` | read | 26 | `dd174d5e31fead47e5db308b61b8b0a784c60fb6bace9dfd0c602952cad951b7` |
| `packages/boot/plugin-market/src/index.ts` | read | 523 | `d8758d50f18bc90866d19e98b767b1bfadf717d94989057d55a2bb4755887bc5` |
| `packages/boot/plugin-market/src/parse-thread.ts` | read | 58 | `64ea68e7dcc50e843154c52113e6e687b898f33d5f7b954f44d7a55ee8d9fddd` |
| `packages/boot/plugin-market/src/parse.ts` | read | 43 | `4fa426e55c4a11196d465b7ab43777f4cec8da87be6bd2345294fc173baef16d` |
| `packages/boot/plugin-market/src/repository-cache.ts` | read | 402 | `0c7b415368079c7193e1981410df38ad4841ee8585e6cb84bdaf991e658eec73` |
| `packages/boot/plugin-market/src/search.ts` | read | 155 | `d88db9df16dcfe1ebde1c5924ed348ef009376a50a8dec949e11bc4f5a5a985c` |
| `packages/boot/plugin-market/src/tools.ts` | read | 141 | `a80ef970584324f0056980a285692972bc9188378364698d9a6d1ea4404345ae` |
| `packages/boot/plugin-market/src/types.ts` | read | 170 | `147491e425bf69b0330144f6c773d84437eb3fd8bc4c009ca1b9aedbc43d3e46` |
| `packages/boot/plugin-market/src/worker.ts` | read | 7 | `26d71e485affbf74dbe05c7a3806de059d801d21dec2bb3c03740fb7d7497030` |
| `packages/boot/plugin-market/tests/built-worker.e2e.ts` | read | 86 | `1d518c272e6dc2ed02e571fd49a95e4a3ac0654f717c5b8f6e904b76ebba47fe` |
| `packages/boot/plugin-market/tests/configuration.spec.ts` | read | 128 | `0c6259c6382d0a27b6d325701fbd8e436a6ac88a5783b099fca339c4975e17fa` |
| `packages/boot/plugin-market/tests/detail-files.spec.ts` | read | 107 | `1a44e19b91ce58c5ec90dd8f27eedbd9bda808abba99934b81cce26dc24ead4b` |
| `packages/boot/plugin-market/tests/detail-reader.spec.ts` | read | 182 | `7c5afc9f00bdf9201456b6fe6b742fdc9044be493239e3e08d7aab7a53289ec7` |
| `packages/boot/plugin-market/tests/detail-remote.spec.ts` | read | 202 | `03654d7f3dc923ef2ddd994f7bc55077dfabe9bf558d586a00af4afa9e6637b5` |
| `packages/boot/plugin-market/tests/fixtures/market.patch.yml` | read | 12 | `bca251bead1d1a1fe739ee749d066e27e6f8dbc2580202a9f459a8171e0a2dd7` |
| `packages/boot/plugin-market/tests/market-parse-failure.spec.ts` | read | 28 | `5b336a697afc527efc9ff677a37a97ec6a2bb9663b40ed8c3d8effccd94d9fec` |
| `packages/boot/plugin-market/tests/market.spec.ts` | pending | 542 | `b60f41d0e69d9dcd4fbe31b4bc92eb77e90c2996d690a3954fdb7a8d6554ec0a` |
| `packages/boot/plugin-market/tests/parse-thread.spec.ts` | read | 73 | `944c94371d0fe3b0c96d6fce596a1c3130bf6025a71cc8f051b00d425cdf633e` |
| `packages/boot/plugin-market/tests/parse-worker.spec.ts` | read | 14 | `5faed3768655e8c9e378be91fadb09f936fe02f497e48ccca5ba1364bb728dbc` |
| `packages/boot/plugin-market/tests/parse.spec.ts` | read | 20 | `b85b53889ec8227c582ab58c114073e5bcd0e85d6ad37bf15e8ef2bce40d96d6` |
| `packages/boot/plugin-market/tests/repository-cache.spec.ts` | read | 295 | `8eefb5396c1078fe952054f71a460f7e0747dbc07f54369967a0fde41f380c22` |
| `packages/boot/plugin-market/tests/tools.spec.ts` | read | 181 | `6c56ee0947cca4e51ed8e243ccbc6bca421cee9a31027506d30dc8ab60f767a2` |
| `packages/bundle/base/cordis.patch.yml` | partial | 531 | `e8269baedbd434f04a9ec3c9106e874e744e195d27fd8476a5006a85eab8d3f7` |
| `packages/client/modules/src/assets.ts` | read | 86 | `c8a7f05107fc1251cdcaeaa74dacfe5b0ec4ea2cdb52d66cfdcc846a80c20d5e` |
| `packages/client/modules/src/index.ts` | read | 1274 | `115cbd884c717fd3da6d7a5c9114aeaa484bfd2a012e3d32e2e4c6d63fcce41d` |
| `packages/client/ui-plugin-manager/src/client/BundleDetailSection.tsx` | read | 60 | `617fc283a136096b72870fe8673caee0754e10eba069ce4f2a8cf4c24a9e83f7` |
| `packages/client/ui-plugin-manager/src/client/config-ledger.ts` | read | 77 | `e5d9f3680919a691cd0f9167e088eea0b956709b62a0320895704c0ec4fa766b` |
| `packages/client/ui-plugin-manager/src/client/detail-store.ts` | read | 124 | `7b6ff1fd4516b8980ec3b58c772060ff40236c382c300fa3f2293d0e8f113897` |
| `packages/client/ui-plugin-manager/src/client/header-scroll.ts` | read | 163 | `c2d50d5a42e6130a5efde3335664a97c1877a943ac94426174cf4c66e4648672` |
| `packages/client/ui-plugin-manager/src/client/index.ts` | read | 175 | `a60608c71b691dfdd4de147cd0383eb16840a11bca0e905fb3ec7cbabdea704d` |
| `packages/client/ui-plugin-manager/src/client/locales.ts` | pending | 2529 | `458743ea38352d80bfe8dbf73d9745f05ffcec5796a375740a5c7a4c3984801a` |
| `packages/client/ui-plugin-manager/src/client/manager-store.ts` | read | 1798 | `57ac86ba55cd382111c0186f33b0f411f561336b9a8efc0fe07c7f4fbd4e7545` |
| `packages/client/ui-plugin-manager/src/client/navigation-store.ts` | read | 34 | `21daf1abdc46ad0c42ed306656d658f548e05dbbb286c21b8cc1f104af8269e6` |
| `packages/client/ui-plugin-manager/src/client/PluginManagerPage.module.css` | pending | 2275 | `0186e86dfd0767b921276156b50524aff13ea86e162fa21dab1aafedb4862ee0` |
| `packages/client/ui-plugin-manager/src/client/PluginManagerPage.tsx` | partial | 2018 | `42d6b921049f90e98b751b99b987b922b9f7e1943caf3ed371caa12fc4d04176` |
| `packages/client/ui-plugin-manager/src/client/PluginRefreshToast.tsx` | read | 32 | `e3988954700a0478d12075f1dd3ba3ec26813aef1d773d17a599fb2bfdd301f7` |
| `packages/client/ui-plugin-manager/src/client/PluginsPanelIcon.tsx` | read | 15 | `bbd6923ee6d3d993017ab7e1a9a08aebf7209ea76a5e8b3cdd34b19d38bb7d30` |
| `packages/client/ui-plugin-manager/src/client/presentation.ts` | read | 198 | `d47d7470bc5a145bb24d3c690275f1a2e94f92c2f27fefaebdac0dc45c69ca09` |
| `packages/client/ui-plugin-manager/src/client/sanitize-install-input.ts` | read | 13 | `99af7f620375757d01c28807a6ffead17a33c1412b0bb5c915072e48b35579fd` |
| `packages/client/ui-plugin-manager/src/client/slot-contract.ts` | read | 178 | `86330fa197154eb7b282c083cf655d105b2a1181a2e962cff8b5eee4bca03845` |
| `packages/client/ui-plugin-manager/src/client/tab-ledger.ts` | read | 42 | `75136d6b2660ddd734bc4b6f01f87adffc948e7391fa98c57ea15fdfc7030e94` |
| `packages/client/ui-plugin-manager/src/client/versions.tsx` | read | 456 | `581ebc0e50e1ea9b36576477d749635b8905a5845e2bade1ef0bab1cdcd7a366` |
| `packages/client/ui-plugin-manager/src/css-modules.d.ts` | read | 6 | `e28410d74a0d763364c04fa690c2ca2202ad3019c74f8f5205e8dc6cba69c02f` |
| `packages/client/ui-plugin-manager/src/index.ts` | read | 86 | `2c495cb8e45c2a581c0ca2263b8731993fd14fb851bff04a33f4fde218c7e336` |
| `packages/client/ui-plugin-manager/tests/browser-plugin.client.spec.tsx` | pending | 328 | `c63c7f3d8f1b40e96bcb1b1e8b4d7f60534f3b2fce8ed1faea840194525d8ff8` |
| `packages/client/ui-plugin-manager/tests/components.client.spec.tsx` | pending | 3127 | `f38cdc6a7fc2334dff1fd650eee4c106b2559155aecb9b73ae9304e8ed458087` |
| `packages/client/ui-plugin-manager/tests/config-ledger.client.spec.ts` | read | 126 | `e5aa3fc4872c4bca256ea9e78d71de0e26a9b83574c82d73d7d6a670c12c1df0` |
| `packages/client/ui-plugin-manager/tests/detail-store.client.spec.ts` | read | 144 | `096353e1776943ef8d0bfac196d6f869acb24bb2746d844c5a61082e7341f041` |
| `packages/client/ui-plugin-manager/tests/header-scroll.client.spec.ts` | pending | 390 | `b70e39ec5733db824b9f85e98e6a878afb39f77dce7432ea94fdd4274fa26a19` |
| `packages/client/ui-plugin-manager/tests/manager-store.client.spec.ts` | pending | 2557 | `7e201a28116cc0972c3a9de79eb93454853d9a068dd79cb34d95ef2278046f0a` |
| `packages/client/ui-plugin-manager/tests/registry-probe.host.spec.ts` | read | 136 | `03eddea201ddd5fb27807cbac6d97bcb24f8e1ec5b2746eaf3d864f5c2783e27` |
| `packages/client/ui-plugin-manager/tests/sanitize-install-input.client.spec.ts` | read | 17 | `753260b36093c2fb6b1961d4b925ce31044316993883d0d08298e503c5865e88` |
| `packages/client/ui-plugin-manager/tests/touch-styles.client.spec.ts` | read | 104 | `1bb1d4f8eb13cc16255d86c3ec08a4d206610656169965d8cc4e046621af78de` |
| `packages/client/ui-plugin-market/src/client/DiscoverSection.module.css` | pending | 450 | `f163d9d39147c95ef08c9b70024ea71dddc3f8a877f1f7f82e4be2b2bf43f532` |
| `packages/client/ui-plugin-market/src/client/DiscoverSection.tsx` | read | 608 | `6082724fbb6332113c2574c8f7066160cb773cd7c3e4ba6a0d173c1463ada918` |
| `packages/client/ui-plugin-market/src/client/index.ts` | read | 58 | `6427f6ff2f8451da164a68abc94978cd8c1c225214672d57c7cc0b7bdf21d1ca` |
| `packages/client/ui-plugin-market/src/client/locales.ts` | pending | 732 | `a18b426e65789ab24d4c841ae3cdf03465f5095039b83d210742766a76b733bc` |
| `packages/client/ui-plugin-market/src/client/market-store.ts` | read | 415 | `d95f70bd40ddaf59833131db29ca87333ee6981bb49f5d93ed39cfe729bf3050` |
| `packages/client/ui-plugin-market/src/client/PluginDetailSection.tsx` | read | 47 | `789b1bf365c1161a7b3629e81e85e443ab9eab11ac3f42d09af52fc6cda8e14b` |
| `packages/client/ui-plugin-market/src/client/presentation.ts` | read | 115 | `8336dbe9166692ecf69b59754242f7d5b1dad0a162752441cf87827e80a256e2` |
| `packages/client/ui-plugin-market/src/css-modules.d.ts` | read | 6 | `e28410d74a0d763364c04fa690c2ca2202ad3019c74f8f5205e8dc6cba69c02f` |
| `packages/client/ui-plugin-market/src/index.ts` | read | 4 | `e0ee0723c325a78e76d625c03736d8952fb75e2937202207c22362221aaf8b5b` |
| `packages/client/ui-plugin-market/tests/browser-plugin.client.spec.ts` | read | 46 | `de93115473813618db3f6373cb127d9e2a7c95edffe36711751daa8b0f4118e6` |
| `packages/client/ui-plugin-market/tests/discover.client.spec.tsx` | read | 461 | `91aae2bcc66cd638993ab3dc963109eb901b5faf1f050c4d67eb11db17c94e1e` |
| `packages/client/ui-plugin-market/tests/market-store.client.spec.ts` | read | 476 | `fc7b1fa9fdb99b199a75d36c0a9c72e28181eb748dc7cc44ecaf750d7b24918b` |
| `packages/client/ui-plugin-market/tests/node-plugin.client.spec.ts` | read | 6 | `e48b411e74e666c24b5a3e978dfa5cb4a038c5e2bda7a736a747c6ba453e6b5c` |
| `packages/client/ui-plugin-market/tests/plugin-detail.client.spec.tsx` | read | 75 | `aca19756667ae9a2b22a5d27a219944fb4ecf62349d7aa4a33985be47fb612ac` |
| `packages/client/ui-plugin-market/tests/presentation.client.spec.ts` | read | 82 | `a50b629f0091d6befbb8c4de8110af81a0d9e6ccc6349d704b60518346657381` |
| `packages/compaction/compaction-basic/src/index.ts` | partial | 476 | `1d2ecc563147967f86842b37289682a4dd7feabccc9d9d8d55cfb01810166f54` |
| `packages/compaction/compaction/src/index.ts` | partial | 195 | `1d50528c7daf5950e79d7edb2fabca48da6682fc536e911c9f64e4d0bdea4ba1` |
| `packages/experimental/plugin-market-bundle/cordis.patch.yml` | read | 10 | `bf99572c619c1fdcdb8251273b715eaba6a990c380d0ab5385fca6566ddb7f7e` |
| `packages/host/plugin-inventory/src/index.ts` | read | 121 | `e8c12615155c5e7a6986db6fa4515071479bf2581d7f19e81d844f82c96cb527` |
| `packages/host/plugin-inventory/src/types.ts` | read | 77 | `06fbba1b655d3369d14a299ea3cfd60ffa1df6838367d1c78fb180a2198172bd` |
| `packages/host/plugin-inventory/tests/inventory.spec.ts` | read | 254 | `2efacd8a839757c55b09e76d5e0be1eb2b3a6b2c2142be954a47fde162f70776` |
| `packages/settings/settings/src/index.ts` | read | 432 | `9e549bb95a902395fccfab74a74b1cff0ae0966c2a93b8138966aec07b758a9e` |
| `packages/settings/settings/src/schema.ts` | read | 79 | `f8bca9076735196c49966e31b729ecb9ed7e3bec4568385f519d3e3d2da50fdc` |
| `packages/util/official-bundles/src/bundles.ts` | read | 78 | `da2843644bec1065e4ef893c5eb688c7f5fad2108cd299c13f8bc4b4e1dd57db` |
| `packages/util/official-bundles/src/plugin-manager.ts` | read | 80 | `19b89a34fad4efaa5d7844fa06df00f8432515b8e7f1a20aa9730a9dfa9f57cf` |
| `packages/util/plugin-detail/src/document.ts` | read | 140 | `c0c8af5d31bfbf0075da0355c5d61213cf036d2792c83e4a52e4472b4fdd7430` |
| `packages/util/plugin-detail/src/files.ts` | read | 283 | `9e53e21a04f9ce5d2cc8803af701b2db86acb03fa566f90dc82800567749cd13` |
| `packages/util/plugin-detail/src/index.ts` | read | 13 | `bf23e2d8eb62680903a872f4a055d1cb20cb5d116e3a3297d36ffc40e40610c9` |
| `packages/util/plugin-detail/src/response.ts` | read | 37 | `d5fd41cbf75c3742c8cccdfe239e31a93bc06ce1b5a68b392fcd2ea91d166c0c` |
| `packages/util/plugin-detail/src/types.ts` | read | 12 | `59931e217bdcbdb99ef88727835be21d9b08da9e91517d57de83d0d9a764a422` |
| `packages/util/plugin-detail/tests/document.spec.ts` | read | 92 | `fa594143ca80165cc1c95b0405d40620fc87be9711f89f738b039a498b39a7ef` |
| `packages/util/plugin-detail/tests/files.spec.ts` | read | 160 | `48414d32e2e5eb7df93c73ba9e5ce877764cb6e75d846f29df76f4b9a865c45d` |
| `packages/util/plugin-market-index/src/index.ts` | read | 330 | `221aeb7cd2ee04d443031b167d9a043dc509880be621c1dd24a6fcd32c7e56f6` |
| `packages/util/plugin-market-index/src/types.ts` | read | 110 | `a6f18d808c59dc212e680ff54085f7a8e9adadb7b0a041960fd363e77e45b02a` |
| `packages/util/plugin-market-index/tests/plugin-market-index.spec.ts` | read | 282 | `d6383d6cf956cf61e59539e6aa1ed59c6c394a4e2ff1cc859a3f0a8baa1fb41b` |
| `packages/storage/storage-json/src/index.ts` | read | 119 | `bae1a1c29859dea20d21c2730bbf3c5a30e31ed6cd7d872b8e1c726e65a33a63` |
| `packages/storage/storage-json/src/single-unit.ts` | read | 161 | `74a937b85df5b5ecd59d707407f0c124af68c096334e62ea5a09ff1ec51bd819` |
| `packages/storage/storage-json/src/atomic.ts` | read | 57 | `09f5e12585dbc937c37206a6eb5de7da60f530d1aa0600754551265b5a1a48eb` |
| `packages/session/session-persistence-jsonl/src/lease.ts` | read | 135 | `377f24b1446382d703d5f1346f44e15a25368a0e7967e5bd41db700a919d7ad8` |
| `packages/session/session-persistence-jsonl/src/index.ts` | partial | 1839 | `1475457333ca86a01f7ea72dcf33de25b02be8b9c670fb32e8b99d8efb54cd81` |
| `packages/session/session-persistence-jsonl/src/win32.ts` | partial | 208 | `410402b1b28047db87bea4c7c60794d0f1f7338c7b736e06fa43e476f479f579` |
| `packages/workspace/workspace/src/spec.ts` | partial | 84 | `5066b6bd70c579cd84c2e3bfc16e0262483d0bcffbb269ea0b1b1a3ca2ad6b41` |
| `packages/workspace/workspace/src/index.ts` | partial | 909 | `9985d242e1151672e2fb374e469a6eda97fe9eabd9118d258cdf9a93dd70c20d` |
| `packages/storage/storage-domain/src/spec.ts` | partial | 163 | `06803154f2f469d605f1815c8ea5840fdca2bb12203b0e9fb0d2dbc0bc6ab306` |
| `packages/storage/storage-domain/src/index.ts` | partial | 237 | `12f9dc7a1ba7bf0d4721e60b03f08a2132e0a8576c328c0b4c179b1c7baedbd8` |
| `packages/api/session-controller/src/agent.ts` | partial | 485 | `3c7c3d82d1a72aa61a4b6ba807ef7734cefe140941fc82701a68d46ee47fbc51` |
| `packages/client/ui-conversation/src/client/skeleton/InputBar.tsx` | partial | 582 | `28b657b559745eb2116a024ea32ef864004d4c4c51542c2aacf65650c808e212` |
| `packages/client/ui-model-selection/src/client/index.ts` | partial | 195 | `a1855fae6407194f00572c9e3c8fba5aa1931e1fd8209f9cd249f972b8d89a51` |
| `packages/client/ui-model-selection/src/client/ModelSelect.tsx` | partial | 687 | `6b1c83fc58d5cc1ff32a4c8c552f95718d51674672366f00ebfa2b797c381eda` |
| `packages/client/ui-conversation/src/client/locales.ts` | partial | 3063 | `af84304ce9d9cb0c38e10e61c44f5ef74fde74c55dd10cb622b790204f3c726d` |
| `packages/client/ui-model-selection/src/client/locales.ts` | partial | 228 | `18d7a56687ff7c6b36d0fb5669af669ef3bb86b5b0c39ab266cacb8f088c5f4a` |
| `packages/client/ui-primitives/src/DetailDocument.tsx` | partial | 120 | `52a5eb16d1dbb0d0bd111d3c7917fe08694bccf68a5213a0ca2ab8c99a48e7bd` |
| `packages/client/ui-settings-models/src/client/index.ts` | partial | 162 | `2acb826773c3591b408e9e38ee8a37f94c7286db48d4e7663d974e5f0941ef8c` |
| `packages/client/ui-settings-models/src/onboarding-config.ts` | partial | 24 | `05538f36f7e457d24f0e5bfc7e1d4a64c9b3354aa647d3fb0d9adc506b481217` |
| `packages/client/ui-settings-models/src/index.ts` | partial | 25 | `5d85cf3de0fb6c90a087860e4ecac44a1b652f95754b2c71188dda1110ba769a` |
| `packages/client/ui-settings-account/src/client/index.ts` | partial | 353 | `40d8c63acf8e7d24bde89dcab0870049b83baf9c36bb2805679ff3866dee4ff3` |
| `@deepseek-ai/dsh-account-controller`（源码已随版本移除） | partial | 121 | `4f8777a8a9ee50c6e8961481de102a3349fe1ee1fcd4da63de1b4c8ef8c422b8` |
| `packages/llm/llm-pi-ai/src/auth.ts` | read | 231 | `50fbdd55f60a95bdc256edfbc2686a3d96e108b3b9d4a441c9649a2870ef9fee` |
| `packages/llm/llm-pi-ai/src/config.ts` | partial | 510 | `ee6063798db8d0845f5216fcb55abe5b3909d63d3d678aa1c6b0edf29e38009a` |
| `packages/client/ui-settings-models/src/client/DeepSeekOnboardingDialog.tsx` | partial | 137 | `0a1ae2e32c4ca822f72118acd33d4f8770968098598f1e4402e8af65c1fe8454` |
| `packages/client/ui-settings-models/src/client/store.ts` | read | 417 | `9d642c5d74f6a5334af5c600460bd1e23523de8008679f6a239e2585528428ef` |
| `packages/bundle/web-app/cordis.patch.yml` | partial | 589 | `62b6436342fc05e9609454fac3587637df7c532f6faedc7dcb58415a68e4160f` |
| `packages/llm/llm-pi-ai/src/discovery.ts` | read | 363 | `6f6a249dce322bebb48e72c35c5113225de187aa2b09cde91d15ecba371aa966` |
| `packages/client/ui-settings-models/src/client/operations.ts` | read | 99 | `84f3eb709ebd05da4609f66590458c4e8dbb59466450cbb003cd04b0fba9d9f4` |
| `packages/client/ui-settings-models/src/client/schema-operations.ts` | read | 26 | `47e323ac7fa6fafe253a15e740ebf52ad0d24eeb9a18404e0936116416586d9c` |
| `packages/llm/llm-pi-ai/src/models.ts` | read | 92 | `5371f5f8e82cc7c70943bb09e0aba1d261df2a76408e45d56651705382b908b9` |
| `packages/client/ui-settings-models/src/client/CustomProviderCard.tsx` | read | 325 | `32f22ebda663139a77372b6cbd698abd9d5b998235e9317f58a6dacd8cfca2a3` |
| `packages/client/ui-settings-models/src/client/ModelListEditor.tsx` | partial | 543 | `8ecbf1a9877e42df3d47527227cf2635fbb7c98cf602c6b547400d8e11050a11` |
| `packages/client/ui-settings-models/src/client/apiKey.ts` | read | 58 | `2081d9ceb971a726f74e0397d8370be401816fd6785121db6422820439b5bd68` |
| `packages/client/ui-settings-models/src/client/ApiKeyInput.tsx` | read | 54 | `01d2b9ac8c657478c615d5f56443c79333325ce38196ec5102ed9fb6df80eaf9` |
| `packages/client/ui-settings-models/src/client/useModelRows.ts` | read | 110 | `dae25b4455243cfd7f0b27a3026f9f8c6c68896b40ee1f82c61c3b9efe04eb42` |
| `packages/client/ui-settings-models/src/client/EditorFooter.tsx` | read | 67 | `20b6c0bfc6b4b387c4d4a98605007362077206867393eec1562a5af56e39e283` |
| `packages/llm/llm-pi-ai/tests/discovery.spec.ts` | read | 551 | `8c09abfe7f99c6dd46278142ccef8dd785f0518a02277284fc1e82c6195bec6f` |

## Access recovery and discovery checkpoint: 2026-11-17

Current inventory: 226 files, 64 read, 53 partial and 109 pending. These totals supersede the earlier batch counts above.

Foreground access to C:\work\dsh-vscode succeeded. The prior inaccessible-environment result does not apply to this execution environment. Git metadata is absent and rg is unavailable; PowerShell reads and SHA-256 checks were used. The 218 existing inventory entries were checked: extension.ts, host/bridge.ts, view/chat-view.ts, webview/main.ts and tests/bridge.spec.ts changed. Their identities are refreshed; extension.ts is downgraded from read to partial until re-read. No concurrent product edits were overwritten.

Completed eleven related discovery/setup files in this checkpoint, including three formerly partial files and eight newly tracked supporting files. This is progress toward a 30-file round, not a completed round. Rechecked host/provider.ts and settings.ts without counting them as new completions. C18 now records the concrete custom-form stale-target risk, existing picker/adoption behavior and credential-only creation retry. No installed UI, real company API or user profile was exercised.

Ran the discovery spec: 31 tests passed. pnpm run test:docs failed in tsx initialization with uv_os_get_passwd ENOMEM before documentation checks. The scheduled audit was privately inspected and remains paused; the user requested a foreground retry, and no automation setting changed. No background test process remains. Next: complete ProviderEditor/ModelsSection and auth/config, trace Remote discovery lifetime/cancellation and company selection persistence, then return to plugin import and multi-window integration. Retain the 30-file round target and source-first company-use objective.

## Migration-only review resumed: 2026-11-17

The user explicitly returned to migration review: identify what DSH's VS Code carrier omitted, without modifying or auditing generic DSH source for its own sake. Only Markdown and minimum isolated verification are authorized. The report now separates reusable upstream observations from migration findings; C20 records workspace URI/execution-host selection and folder-lifecycle qualification. Task-one repairs are a separate activity. The source now includes Office/PDF/image opening branches in editor.ts, observed during this batch; that concurrent repair is preserved and not a new-artifact acceptance claim.

This round fully read 30 related VS Code files about startup/workspace binding, settings/local-plugin mounting, host-owned editor/terminal adapters and their supporting probes/tests. Re-read files are separated from first completions below. Excerpts from companion/main.ts and companion-bridge.ts were also followed, but do not count among those 30 completions.

An in-memory DshHost probe confirmed first-root selection, loss of remote/virtual URI scheme into fsPath, and the existing empty-folder refusal. It started no companion, contacted no endpoint and modified no profile. Eight selected unit files passed 38 tests; these cover helper behavior rather than remote/virtual/multi-root GUI use. Existing smoke scripts were read, not rerun as actual SecretStorage or installed-plugin acceptance. Raw local-plugin mounting still requires C3/C4/C6's existing distinctions; no second installer is proposed.

All prior inventory fingerprints were checked. Packaging/release/preparation scripts and editor.ts changed outside this review; updated identities, re-read editor.ts, and downgraded the previously read preparation script to partial. No product source was edited. The hourly review task was resumed with the user's narrowed purpose; cadence is unchanged, and development/upstream-release work is not resumed. Future scheduled environment access remains unverified. No foreground check remains running. Next: finish the existing client plugin install/restart paths and actual settings ownership, using migration scenarios rather than generic source cleanup.

| File | State | Lines | SHA-256 |
| --- | --- | ---: | --- |
| `apps/vscode/src/host/webview-cache.ts` | read | 35 | `a03a72bcb02557ba2f943c82c4a1b70af490a49b2002d37f2745fa08b92777f5` |
| `apps/vscode/tests/webview-cache.spec.ts` | read | 63 | `cfe439c32d6056a9eb1d652f74c653bf7313ff53d3cbc345d456cffd67a3a866` |

Current inventory totals: read=84, partial=51, pending=93. Round accounting: 19 existing partial/pending files completed, 2 supporting files newly tracked and completed, 9 previously complete files re-read. These totals supersede older checkpoints.

Files read in this round:

- `apps/vscode/src/extension.ts`
- `apps/vscode/src/host/plugins.ts`
- `apps/vscode/tests/plugins.spec.ts`
- `apps/vscode/scripts/plugin-smoke.ts`
- `apps/vscode/src/host/env.ts`
- `apps/vscode/tests/env.spec.ts`
- `apps/vscode/src/host/host.ts`
- `apps/vscode/package.json`
- `apps/vscode/tests/host-mode.spec.ts`
- `apps/vscode/tests/host-lifecycle.spec.ts`
- `apps/vscode/src/provider/editor-provider.ts`
- `apps/vscode/src/host/boot.ts`
- `apps/vscode/tests/boot.spec.ts`
- `apps/vscode/src/host/compat.ts`
- `apps/vscode/tests/compat.spec.ts`
- `apps/vscode/src/host/diagnostics.ts`
- `apps/vscode/tests/diagnostics.spec.ts`
- `apps/vscode/src/host/provider.ts`
- `apps/vscode/src/host/settings.ts`
- `apps/vscode/tests/provider.spec.ts`
- `apps/vscode/src/host/terminal.ts`
- `apps/vscode/src/provider/terminal-provider.ts`
- `apps/vscode/tests/terminal.spec.ts`
- `apps/vscode/src/host/editor.ts`
- `apps/vscode/src/host/webview-cache.ts`
- `apps/vscode/tests/webview-cache.spec.ts`
- `apps/vscode/scripts/workspace-smoke.ts`
- `apps/vscode/scripts/shell-provider-smoke.ts`
- `apps/vscode/scripts/secret-smoke.ts`
- `apps/vscode/profile/vscode.patch.yml`

## Manual plugin operations and settings batch: 2026-11-17

Completed 30 related files: 22 previously partial/pending files and eight re-reads. All 228 tracked fingerprints matched; no concurrent product change was overwritten. Inventory totals: 106 read, 44 partial, 78 pending. These totals supersede earlier checkpoints. The hourly automation remains paused and task-one acceptance remains closed.

The owner report records additional concrete methods under existing C5/C6/C11/C19: native chooser reuse through the add-action slot; durable restart-required state; replacement of absent-CLI removal instructions; cautious failed-update outcome copy; retention of existing live settings, redaction and revision/override refusals. Locale-message and backend-manager follow-up excerpts do not count as additional fully read files.

Executed the manager-store, detail-store, config-ledger, registry-probe and inventory specs: five files, 162 tests passed. No native chooser, real package install/update, company API, real profile mutation or GUI operation ran. No product code changed and no helper remains running. Next: installed client module/asset delivery and remaining settings-page adapters.

Files completed from partial/pending:

- `packages/client/ui-plugin-manager/src/client/header-scroll.ts`
- `packages/client/ui-plugin-manager/src/client/index.ts`
- `packages/client/ui-plugin-manager/src/client/manager-store.ts`
- `packages/client/ui-plugin-manager/src/client/navigation-store.ts`
- `packages/client/ui-plugin-manager/src/client/PluginManagerPage.tsx`
- `packages/client/ui-plugin-manager/src/client/PluginsPanelIcon.tsx`
- `packages/client/ui-plugin-manager/src/client/slot-contract.ts`
- `packages/client/ui-plugin-manager/src/client/tab-ledger.ts`
- `packages/client/ui-plugin-manager/src/client/versions.tsx`
- `packages/client/ui-plugin-manager/src/css-modules.d.ts`
- `packages/client/ui-plugin-manager/tests/config-ledger.client.spec.ts`
- `packages/client/ui-plugin-manager/tests/detail-store.client.spec.ts`
- `packages/client/ui-plugin-manager/tests/registry-probe.host.spec.ts`
- `packages/client/ui-plugin-manager/tests/sanitize-install-input.client.spec.ts`
- `packages/client/ui-plugin-manager/tests/touch-styles.client.spec.ts`
- `packages/host/plugin-inventory/src/index.ts`
- `packages/host/plugin-inventory/src/types.ts`
- `packages/host/plugin-inventory/tests/inventory.spec.ts`
- `packages/settings/settings/src/index.ts`
- `packages/settings/settings/src/schema.ts`
- `packages/util/official-bundles/src/bundles.ts`
- `packages/util/official-bundles/src/plugin-manager.ts`

Previously complete files re-read:

- `packages/boot/config-editor/src/index.ts`
- `packages/client/ui-plugin-manager/src/client/BundleDetailSection.tsx`
- `packages/client/ui-plugin-manager/src/client/config-ledger.ts`
- `packages/client/ui-plugin-manager/src/client/detail-store.ts`
- `packages/client/ui-plugin-manager/src/client/PluginRefreshToast.tsx`
- `packages/client/ui-plugin-manager/src/client/presentation.ts`
- `packages/client/ui-plugin-manager/src/client/sanitize-install-input.ts`
- `packages/client/ui-plugin-manager/src/index.ts`

## Manual companion resources and shared settings batch: 2026-11-17

Completed 30 files: eight previously partial/pending entries and 22 newly tracked supporting files. Two additional build/module consumers remain partial. All 228 previous fingerprints matched. Current inventory: 252 files; 136 read, 40 partial, 76 pending. These totals supersede prior checkpoints.

C21 records omitted companion forwarding for asset-result, upload-ack, upload-result and stream-uplink-ack. An isolated invocation of the actual stdout callback forwarded the three existing request/downlink responses and discarded those four kinds. C22 records the missing preparation of package-image/CSS asset mappings despite an existing reusable registry route. The settings mirror/forms already implement ordered writes, revision fencing, accepted-state folding and failed-write recovery. Do not replace those mechanisms or conflate settings observations with completion of ProviderEditor/ModelsSection.

Executed six root suites: 72 passed; the extension bridge suite: three passed. The callback probe is separate from those passing tests and ran no companion or GUI. No product code, user profile, real plugin installation or API was changed. Hourly automation remains paused, task-one acceptance remains closed, and no helper is running. Next: ModelsSection/ProviderEditor and settings error presentation, followed by remaining plugin-market paths.

Files read completely this round:

- `packages/client/modules/src/assets.ts`
- `packages/client/modules/src/index.ts`
- `packages/client/modules/src/client/index.ts`
- `packages/client/modules/src/client/entry-lifecycle.ts`
- `packages/client/modules/src/client/notify.ts`
- `packages/client/modules/src/client/release-change.ts`
- `apps/vscode/src/host/bridge.ts`
- `apps/vscode/src/webview/main.ts`
- `apps/vscode/src/view/chat-view.ts`
- `apps/vscode/src/host/companion-bridge.ts`
- `apps/vscode/src/companion/main.ts`
- `packages/client/ui-settings/src/index.ts`
- `packages/client/ui-settings/src/developer-tools-settings.ts`
- `packages/client/ui-settings/src/css-modules.d.ts`
- `packages/client/ui-settings/src/client/index.ts`
- `packages/client/ui-settings/src/client/developer-tools.ts`
- `packages/client/ui-settings/src/client/schema.ts`
- `packages/client/ui-settings/src/client/contract/slots.ts`
- `packages/client/ui-settings/src/client/config-form-types.ts`
- `packages/client/ui-settings/src/client/config-form.ts`
- `packages/client/ui-settings/src/client/settings-mirror.ts`
- `apps/vscode/tests/bridge.spec.ts`
- `packages/client/modules/tests/assets.client.spec.ts`
- `packages/client/modules/tests/package-assets.client.spec.ts`
- `packages/client/ui-settings/tests/config.host.spec.ts`
- `packages/client/ui-settings/tests/developer-tools.client.spec.ts`
- `packages/client/ui-settings/tests/plugin.client.spec.ts`
- `packages/client/ui-settings/tests/schema.client.spec.ts`
- `packages/client/ui-settings/tests/settings-mirror.client.spec.ts`
- `packages/client/ui-settings/tests/while-served.client.spec.ts`

Newly tracked supporting files and excerpt-only consumers:

| File | State | Lines | SHA-256 |
| --- | --- | ---: | --- |
| `packages/client/modules/src/client/index.ts` | read | 69 | `cd27cc3a413b7751793bdf8c0ec319c455a5ae73844e6764a94ac58d53f5e98f` |
| `packages/client/modules/src/client/entry-lifecycle.ts` | read | 28 | `1b6f54b4fbebf5c440e753b9c104d4741e632b744b496a6a23af6f8fc20cc198` |
| `packages/client/modules/src/client/notify.ts` | read | 17 | `e1015b1044e66d86ec7d347bf1a441f672b1c2e172682195ad390087d25d0891` |
| `packages/client/modules/src/client/release-change.ts` | read | 88 | `756a26411ba30c4da16e48c5367a6b941b8f2f381c2e49823bc5fca65e35aada` |
| `packages/client/ui-settings/src/index.ts` | read | 25 | `90887278a158d856584a71c889f743c327446c37bc2563d422af0e4cb3001b62` |
| `packages/client/ui-settings/src/developer-tools-settings.ts` | read | 19 | `ed8af896b0b0fe4be432842d8b837b43d6e7a14e0c3f5030d54e274c3149ff78` |
| `packages/client/ui-settings/src/css-modules.d.ts` | read | 6 | `e28410d74a0d763364c04fa690c2ca2202ad3019c74f8f5205e8dc6cba69c02f` |
| `packages/client/ui-settings/src/client/index.ts` | read | 54 | `63d15aa09f92e3e3bd890178d5052aa3bcd73783b756d95d6cd0758ddd1b0508` |
| `packages/client/ui-settings/src/client/developer-tools.ts` | read | 37 | `ce38ff52a9c22a53f7e021d39d148ff1d477b5de61203a0c2442738623311b43` |
| `packages/client/ui-settings/src/client/schema.ts` | read | 158 | `dabe5d1e34375ca310fd09b666cda9c3ac5b6f61b38ffcc96eff9aef3dda1542` |
| `packages/client/ui-settings/src/client/contract/slots.ts` | read | 155 | `2318031c951e80df0185be3fff1a55faf8d4932c2b36c16940d3ee33dce68060` |
| `packages/client/ui-settings/src/client/config-form-types.ts` | read | 74 | `68384732dca9f586dffe0d3fa9b4e7b448ff23ca36f051840312f1e73fc6f75c` |
| `packages/client/ui-settings/src/client/config-form.ts` | read | 328 | `2b5ef40f2bb06c1af50152d494aaf72c10b7127d563d86e7726b12342e3f8f5b` |
| `packages/client/ui-settings/src/client/settings-mirror.ts` | read | 205 | `520fe2ac60c4cf9fcef7e64cf91c4b84999b9dec49117cdd5a7e575ef6725af0` |
| `packages/client/modules/tests/assets.client.spec.ts` | read | 87 | `6e2a1430dde092654e3dbfdd9129605e25b454f68d191530b3aee3361fc9613d` |
| `packages/client/modules/tests/package-assets.client.spec.ts` | read | 317 | `7fd74edac52d720373d3c57cae9a1972fc7e64324a4ccac60977a2a58c42b581` |
| `packages/client/ui-settings/tests/config.host.spec.ts` | read | 19 | `bfe0740a8d92089a3c4011b2f5362b7ea9266ec4b5dab3cad131ac13295002fa` |
| `packages/client/ui-settings/tests/developer-tools.client.spec.ts` | read | 113 | `2adc259f95639ef70bfa085d0e67a5e4fd82a33ee0c443742313bfb6bd509d95` |
| `packages/client/ui-settings/tests/plugin.client.spec.ts` | read | 75 | `ca805c47ca26653b92e17e88a01aa070b50a84897dbdb9a130d58b51e198d7a7` |
| `packages/client/ui-settings/tests/schema.client.spec.ts` | read | 101 | `0c46d1338c377b4e8d218979c497d880c92b975438fda0c5ea7f1fc8ed8e5a90` |
| `packages/client/ui-settings/tests/settings-mirror.client.spec.ts` | read | 210 | `eb85fd8937722428e5f608a1bb6e28f8af4423ecf8c3123ed83d8356c9bf6138` |
| `packages/client/ui-settings/tests/while-served.client.spec.ts` | read | 94 | `9ce3c7aee7aedf1b7f4dfcd56ff6a9b02e3287519d80879936c5c41e0cfc3130` |
| `packages/client/modules/src/client/system.ts` | partial | 489 | `f3333fc85ca0a454327ebe3eb705346130a53d51f177597583134c2d93c57ca5` |
| `packages/client/tsdown.client.ts` | partial | 1047 | `1e53758650a318f2645c717ad67668450e21f890ee70cf595512d1796f099175` |

## Manual company-model editor batch: 2026-11-17

Completed 30 related files: 15 re-reads, one existing partial source and 14 newly tracked supporting files. One additional credentials provider remains partial after focused source-method inspection. All 252 prior fingerprints matched. Current totals: 267 files, 151 read, 40 partial, 76 pending. Pending plugin-market work is unchanged; these totals are not whole-repository completion.

Refined C16 with verified managed-file versus launch-environment precedence, C18 with the prospective endpoint after clearing an override, and C19 with inherited reset/ownership behavior. Existing staged settings/key retry, explicit model adoption and protected deployment-owned profiles remain reusable. The fixture-only credentials-method probe reported file then env after removal of the managed fixture; no real key was accessed.

Four selected Models suites passed 140 tests. provider-form.client.spec.tsx was executed, not fully read; do not count it as complete. No installed GUI, company API, real credential/profile mutation or product code change occurred. No helper is running. Task-one acceptance remains closed, hourly review remains paused. Next: existing partial/pending market search/detail/repository sources; avoid repeating completed Models files unnecessarily.

Fully read this round:

- `packages/client/ui-settings-models/src/client/ProviderEditor.tsx`
- `packages/client/ui-settings-models/src/client/ModelsSection.tsx`
- `packages/client/ui-settings-models/src/client/CustomProviderCard.tsx`
- `packages/client/ui-settings-models/src/client/ModelListEditor.tsx`
- `packages/client/ui-settings-models/src/client/ModelRow.tsx`
- `packages/client/ui-settings-models/src/client/ModelInputTypes.tsx`
- `packages/client/ui-settings-models/src/client/apiKey.ts`
- `packages/client/ui-settings-models/src/client/ApiKeyInput.tsx`
- `packages/client/ui-settings-models/src/client/EditorFooter.tsx`
- `packages/client/ui-settings-models/src/client/schema-operations.ts`
- `packages/client/ui-settings-models/src/client/protocol-label.ts`
- `packages/client/ui-settings-models/src/client/slot-contract.ts`
- `packages/client/ui-settings-models/src/client/OnboardingModal.tsx`
- `packages/client/ui-settings-models/src/client/welcome-store.ts`
- `packages/client/ui-settings-models/src/client/WelcomeNotice.tsx`
- `packages/client/ui-settings-models/src/client/index.ts`
- `packages/client/ui-settings-models/src/client/store.ts`
- `packages/client/ui-settings-models/src/client/operations.ts`
- `packages/client/ui-settings-models/src/client/useModelRows.ts`
- `packages/client/ui-settings-models/src/onboarding-config.ts`
- `packages/client/ui-settings-models/src/onboarding-copy.ts`
- `packages/client/ui-settings-models/src/index.ts`
- `packages/llm/llm-pi-ai/src/auth.ts`
- `packages/llm/llm-pi-ai/src/models.ts`
- `packages/client/ui-settings-models/tests/readiness.client.spec.ts`
- `packages/client/ui-settings-models/tests/settings-schema.client.ts`
- `packages/client/ui-settings-models/tests/model-list-catalog.client.spec.tsx`
- `packages/client/ui-settings-models/tests/model-input-types.client.spec.tsx`
- `apps/vscode/src/host/provider.ts`
- `apps/vscode/src/host/settings.ts`

New supporting inventory:

| File | State | Lines | SHA-256 |
| --- | --- | ---: | --- |
| `packages/client/ui-settings-models/src/client/ProviderEditor.tsx` | partial | 607 | `9ae5438b8ae4e8e8b4c745947a9580fb0025a0c7173e452174b73b30faa06034` |
| `packages/client/ui-settings-models/src/client/ModelsSection.tsx` | partial | 769 | `d288249d1cb6d53fe7d7c7bf9a22449c469fdb0d79fd2171e36b78fd19c65b19` |
| `packages/client/ui-settings-models/src/client/ModelRow.tsx` | partial | 191 | `39ae619262b84d89f79f148eb49d51e0101cbb665583ef8062e034b234efcb98` |
| `packages/client/ui-settings-models/src/client/ModelInputTypes.tsx` | read | 61 | `0889f2893c6d5105440ce0d0028476f7cfd4ecc37a416f3d76eff31b2fe27cbd` |
| `packages/client/ui-settings-models/src/client/protocol-label.ts` | read | 27 | `d7b5bf8b367a7248b24de51f4a828a87abde903935d216175074d51a5e06fed7` |
| `packages/client/ui-settings-models/src/client/slot-contract.ts` | read | 58 | `1098f18d118156c7ac70a7c214d5ef6b271182680c2e3bd73e4f0ed97cef8853` |
| `packages/client/ui-settings-models/src/client/OnboardingModal.tsx` | read | 52 | `9193fb68365d6aeec6cd8a8755be6e9b79b8c69eb3c51af0015eb3f3b65c155f` |
| `packages/client/ui-settings-models/src/client/welcome-store.ts` | read | 120 | `01e4fc8ca890bc73a8375a76b3a0439dceeda9967b5ca7a249a9d531cb36fb3e` |
| `packages/client/ui-settings-models/src/client/WelcomeNotice.tsx` | read | 77 | `d4d26399cdfc5a7aa59a98cea1d2697b1d5fcf322d019acb1dacbc2764700a25` |
| `packages/client/ui-settings-models/src/onboarding-copy.ts` | read | 11 | `28b187200bbe4a3ffa840537f9cea12d228da835703b51cd5cf3afaf41d7e6f8` |
| `packages/client/ui-settings-models/tests/readiness.client.spec.ts` | read | 130 | `3b257d973fa3c949bde2c0e77a0721926da8151a9ecf5f05cf765110dfd2b20e` |
| `packages/client/ui-settings-models/tests/settings-schema.client.ts` | read | 6 | `e26ae440993998369f4d0b9aa6c9beb1049796445ff34b0fde474dbf627c2253` |
| `packages/client/ui-settings-models/tests/model-list-catalog.client.spec.tsx` | partial | 285 | `34edad8863aac448f90b08c006731909b8a8a030ab77435ef7b12ec62319695e` |
| `packages/client/ui-settings-models/tests/model-input-types.client.spec.tsx` | read | 84 | `3ca08403060d51c185d126c91571cfbdbbd0b8cef7228aaaf1b25bc93ba41ae7` |
| `packages/credentials/credentials-local/src/index.ts` | partial | 916 | `159f442540a8f1069acc438ae846b6900249b049d57b5735fca9b64df39c8300` |

## Manual market and repository batch: 2026-11-17

Completed 32 full-file reads: 25 incomplete entries and 7 rereads. Compared every tracked fingerprint: 27 changed files; market index.ts was reread after its concurrent change, and 20 other previously read files were downgraded to partial. Current counts: 267 total, 156 read, 55 partial, 56 pending. These counts describe current-content reading, not implementation acceptance. The owner report contains deployment constraints and the 118 passing focused tests. No product code or automation changed in this review.

Fully read paths:

- `packages/boot/plugin-market/src/repository-cache.ts`
- `packages/client/ui-plugin-market/src/client/DiscoverSection.tsx`
- `packages/boot/plugin-market/src/index.ts`
- `packages/boot/plugin-market/src/search.ts`
- `packages/boot/plugin-market/src/parse-thread.ts`
- `packages/boot/plugin-market/src/parse.ts`
- `packages/boot/plugin-market/src/worker.ts`
- `packages/boot/plugin-market/src/index-url.ts`
- `packages/boot/plugin-market/src/detail-files.ts`
- `packages/boot/plugin-market/src/detail.ts`
- `packages/boot/plugin-market/src/types.ts`
- `packages/boot/plugin-market/src/tools.ts`
- `packages/client/ui-plugin-market/src/client/market-store.ts`
- `packages/client/ui-plugin-market/src/client/index.ts`
- `packages/client/ui-plugin-market/src/client/presentation.ts`
- `packages/client/ui-plugin-market/src/client/PluginDetailSection.tsx`
- `packages/boot/plugin-market/tests/parse-thread.spec.ts`
- `packages/boot/plugin-market/tests/parse-worker.spec.ts`
- `packages/boot/plugin-market/tests/parse.spec.ts`
- `packages/boot/plugin-market/tests/market-parse-failure.spec.ts`
- `packages/boot/plugin-market/tests/built-worker.e2e.ts`
- `packages/client/ui-plugin-market/tests/browser-plugin.client.spec.ts`
- `packages/client/ui-plugin-market/tests/node-plugin.client.spec.ts`
- `packages/client/ui-plugin-market/tests/plugin-detail.client.spec.tsx`
- `packages/client/ui-plugin-market/tests/presentation.client.spec.ts`
- `packages/client/ui-plugin-market/src/index.ts`
- `packages/client/ui-plugin-market/src/css-modules.d.ts`
- `packages/experimental/plugin-market-bundle/cordis.patch.yml`
- `packages/util/plugin-detail/src/response.ts`
- `packages/util/plugin-detail/src/types.ts`
- `packages/util/plugin-detail/src/index.ts`
- `packages/util/plugin-detail/src/document.ts`

Changed tracked paths (retain concurrent work; complete review remains pending except the market index reread):

- `apps/vscode/package.json`
- `apps/vscode/profile/vscode.patch.yml`
- `apps/vscode/scripts/prepare-standalone-runtime.mjs`
- `apps/vscode/src/extension.ts`
- `apps/vscode/src/host/boot.ts`
- `apps/vscode/src/host/diagnostics.ts`
- `apps/vscode/src/host/env.ts`
- `apps/vscode/src/host/host.ts`
- `apps/vscode/src/host/plugins.ts`
- `apps/vscode/src/host/provider.ts`
- `apps/vscode/src/host/settings.ts`
- `apps/vscode/tests/boot.spec.ts`
- `apps/vscode/tests/diagnostics.spec.ts`
- `apps/vscode/tests/host-lifecycle.spec.ts`
- `apps/vscode/tests/plugins.spec.ts`
- `apps/vscode/tests/provider.spec.ts`
- `packages/boot/plugin-manager/src/bundle-detail.ts`
- `packages/boot/plugin-manager/src/index.ts`
- `packages/boot/plugin-manager/src/types.ts`
- `packages/boot/plugin-manager/tests/bundle-detail.spec.ts`
- `packages/boot/plugin-market/src/index.ts`
- `packages/boot/plugin-market/tests/detail-remote.spec.ts`
- `packages/client/ui-plugin-manager/src/client/BundleDetailSection.tsx`
- `packages/client/ui-plugin-manager/src/client/locales.ts`
- `packages/client/ui-plugin-manager/tests/components.client.spec.tsx`
- `packages/client/ui-settings-models/src/client/ModelListEditor.tsx`
- `packages/client/ui-settings-models/tests/model-list-catalog.client.spec.tsx`

## Manual index/detail and installation-support batch: 2026-11-17

Fully read 30 files: 27 incomplete or changed entries completed and 3 unchanged rereads. Current inventory: 267 total, 174 read, 62 partial, 31 pending. 24 tracked fingerprints changed since the previous record; other changed formerly complete files remain partial. No product implementation was performed by this review. Source/test reading does not certify concurrent C1–C20 changes.

Full-file reads:

- `packages/util/plugin-market-index/src/index.ts`
- `packages/util/plugin-market-index/src/types.ts`
- `packages/boot/plugin-market/tests/configuration.spec.ts`
- `packages/boot/plugin-market/tests/detail-files.spec.ts`
- `packages/boot/plugin-market/tests/detail-reader.spec.ts`
- `packages/boot/plugin-market/tests/detail-remote.spec.ts`
- `packages/boot/plugin-market/tests/repository-cache.spec.ts`
- `packages/util/plugin-market-index/tests/plugin-market-index.spec.ts`
- `packages/util/plugin-detail/tests/document.spec.ts`
- `packages/util/plugin-detail/tests/files.spec.ts`
- `packages/boot/plugin-market/tests/tools.spec.ts`
- `packages/boot/plugin-market/tests/fixtures/market.patch.yml`
- `packages/boot/plugin-manager/tests/install-spec.spec.ts`
- `packages/boot/plugin-manager/tests/official-install-target.spec.ts`
- `packages/client/ui-plugin-market/tests/market-store.client.spec.ts`
- `packages/client/ui-plugin-market/src/client/market-store.ts`
- `apps/vscode/profile/vscode.patch.yml`
- `apps/vscode/src/view/chat-view.ts`
- `packages/client/ui-plugin-manager/src/index.ts`
- `packages/client/ui-plugin-manager/tests/registry-probe.host.spec.ts`
- `packages/boot/plugin-manager/tests/diagnostic.spec.ts`
- `packages/boot/plugin-manager/tests/git-environment.ts`
- `packages/boot/plugin-manager/tests/operation-logs.spec.ts`
- `packages/boot/plugin-manager/tests/versions.spec.ts`
- `packages/boot/plugin-manager/tests/run-tree.spec.ts`
- `packages/boot/plugin-manager/tests/registry.spec.ts`
- `packages/boot/plugin-manager/tests/patch.spec.ts`
- `packages/boot/plugin-manager/tests/build-approval.spec.ts`
- `packages/boot/plugin-manager/tests/github-connection.spec.ts`
- `packages/boot/plugin-manager/tests/git-transport.spec.ts`

Changed tracked files:

- `apps/vscode/scripts/companion-smoke.mjs`
- `apps/vscode/scripts/package-vsix.mjs`
- `apps/vscode/scripts/prepare-standalone-runtime.mjs`
- `apps/vscode/scripts/sandbox-smoke.mjs`
- `apps/vscode/src/companion/main.ts`
- `apps/vscode/src/host/boot.ts`
- `apps/vscode/src/host/bridge.ts`
- `apps/vscode/src/host/companion-bridge.ts`
- `apps/vscode/src/host/host.ts`
- `apps/vscode/src/view/chat-view.ts`
- `apps/vscode/src/webview/main.ts`
- `apps/vscode/tests/bridge.spec.ts`
- `apps/vscode/tests/host-lifecycle.spec.ts`
- `apps/vscode/tests/runtime-layout.spec.ts`
- `packages/boot/plugin-manager/src/index.ts`
- `packages/boot/plugin-manager/src/types.ts`
- `packages/boot/plugin-manager/tests/manager.spec.ts`
- `packages/client/ui-plugin-manager/src/client/locales.ts`
- `packages/client/ui-plugin-manager/src/client/manager-store.ts`
- `packages/client/ui-plugin-manager/src/client/PluginManagerPage.module.css`
- `packages/client/ui-plugin-manager/src/client/PluginManagerPage.tsx`
- `packages/client/ui-plugin-manager/src/client/presentation.ts`
- `packages/client/ui-plugin-manager/tests/components.client.spec.tsx`
- `packages/client/ui-plugin-manager/tests/manager-store.client.spec.ts`

| File | State | Lines | SHA-256 |
| --- | --- | --- | --- |
| `apps/vscode/tests/settings.spec.ts` | read | 91 | `458ac04c4a2932c6bc7c6ab65dacc7b73bae396b1fa0f8c8f4d8facb00fbd9f6` |

## Manual adapter recheck and completion scope: 2026-11-17

Fully read 15 files: 14 previously incomplete/currently changed entries, 0 unchanged rereads, 1 newly tracked support file. Current inventory 268: 188 read, 50 partial, 30 pending. This is the migration investigation inventory, not the whole repository. Closed reading means the recorded content was read; it does not mean the associated defect is fixed.

Read paths:

- `apps/vscode/src/host/env.ts`
- `apps/vscode/src/host/provider.ts`
- `apps/vscode/src/host/settings.ts`
- `apps/vscode/src/host/diagnostics.ts`
- `apps/vscode/src/host/plugins.ts`
- `apps/vscode/src/host/boot.ts`
- `apps/vscode/src/host/companion-bridge.ts`
- `apps/vscode/src/extension.ts`
- `apps/vscode/package.json`
- `apps/vscode/tests/plugins.spec.ts`
- `apps/vscode/tests/provider.spec.ts`
- `apps/vscode/tests/diagnostics.spec.ts`
- `apps/vscode/tests/boot.spec.ts`
- `apps/vscode/tests/settings.spec.ts`
- `packages/client/ui-plugin-market/tests/discover.client.spec.tsx`

Fingerprint changes observed this round:

- `apps/vscode/src/view/chat-view.ts`
- `packages/client/ui-plugin-manager/src/client/locales.ts`
- `packages/client/ui-plugin-manager/src/client/manager-store.ts`
- `packages/client/ui-plugin-manager/src/client/PluginManagerPage.tsx`
- `packages/client/ui-plugin-manager/src/client/presentation.ts`
- `packages/client/ui-plugin-manager/tests/components.client.spec.tsx`
- `packages/client/ui-plugin-manager/tests/manager-store.client.spec.ts`

## Manual lifecycle/transport and runtime reading: 2026-11-17

Fully read 20 files: 19 previously incomplete/currently changed entries, 1 unchanged rereads, 0 newly tracked support file. Current inventory 268: 207 read, 42 partial, 19 pending. This is the migration investigation inventory, not the whole repository. Closed reading means the recorded content was read; it does not mean the associated defect is fixed.

Read paths:

- `apps/vscode/src/host/host.ts`
- `apps/vscode/tests/host-lifecycle.spec.ts`
- `apps/vscode/tests/host-mode.spec.ts`
- `apps/vscode/src/host/bridge.ts`
- `apps/vscode/src/companion/main.ts`
- `apps/vscode/src/webview/main.ts`
- `apps/vscode/src/view/chat-view.ts`
- `apps/vscode/tests/bridge.spec.ts`
- `apps/vscode/scripts/transport-smoke.mjs`
- `apps/vscode/scripts/bridge-upload-smoke.ts`
- `apps/vscode/scripts/boot-smoke.ts`
- `apps/vscode/scripts/prepare-runtime.mjs`
- `apps/vscode/scripts/zip.mjs`
- `apps/vscode/scripts/check-utf8.cjs`
- `apps/vscode/scripts/runtime-layout.mjs`
- `apps/vscode/scripts/companion-smoke.mjs`
- `apps/vscode/scripts/sandbox-smoke.mjs`
- `apps/vscode/scripts/shell-smoke.ts`
- `apps/vscode/deploy/package.json`
- `apps/vscode/tests/runtime-layout.spec.ts`

Fingerprint changes observed this round:

- `apps/vscode/src/view/chat-view.ts`

| File | State | Lines | SHA-256 |
| --- | --- | --- | --- |
| `packages/boot/plugin-manager/src/local-bundle.ts` | read | 150 | `6f4115a847f2d0c0ca0c37aae6422997e5d9f0b21cc5b119d9a44b23b5a2378b` |

## Manual manager recovery and restart state: 2026-11-17

Fully read 11 files: 10 previously incomplete/currently changed entries, 0 unchanged rereads, 1 newly tracked support file. Current inventory 269: 208 read, 43 partial, 18 pending. This is the migration investigation inventory, not the whole repository. Closed reading means the recorded content was read; it does not mean the associated defect is fixed.

Read paths:

- `packages/boot/plugin-manager/src/index.ts`
- `packages/boot/plugin-manager/src/bundle-detail.ts`
- `packages/client/ui-plugin-manager/src/client/BundleDetailSection.tsx`
- `packages/client/ui-plugin-manager/src/client/presentation.ts`
- `packages/client/ui-plugin-manager/src/client/manager-store.ts`
- `packages/boot/plugin-manager/src/tools.ts`
- `packages/boot/plugin-manager/src/types.ts`
- `packages/boot/plugin-manager/tests/bundle-detail.spec.ts`
- `packages/boot/app-boot/src/plugin-compatibility.ts`
- `packages/boot/app-boot/src/profile-plugins.ts`
- `packages/boot/plugin-manager/src/local-bundle.ts`

Fingerprint changes observed this round:

- `apps/vscode/profile/vscode.patch.yml`
- `apps/vscode/src/host/bridge.ts`
- `apps/vscode/src/host/companion-bridge.ts`
- `apps/vscode/src/webview/main.ts`
- `packages/client/ui-settings-models/src/client/index.ts`
- `packages/client/ui-settings-models/src/onboarding-config.ts`
- `packages/client/ui-settings-models/src/index.ts`
- `packages/client/ui-settings-models/src/client/ModelListEditor.tsx`
- `packages/client/ui-settings-models/src/client/ProviderEditor.tsx`
- `packages/client/ui-settings-models/src/client/ModelsSection.tsx`
- `packages/client/ui-settings-models/src/client/ModelRow.tsx`
- `packages/client/ui-settings-models/tests/model-list-catalog.client.spec.tsx`

## Initial scan manifest

All remaining files scanned at cutoff (SHA-256, lines and diagnostic arrays are in .tmp/initial-final-scan.json):

- `apps/desktop-host/src/cli.ts`
- `apps/desktop-host/src/index.ts`
- `apps/vscode/profile/vscode.patch.yml`
- `apps/vscode/scripts/office-smoke.ts`
- `apps/vscode/scripts/package-release.mjs`
- `apps/vscode/scripts/package-vsix.mjs`
- `apps/vscode/scripts/prepare-standalone-runtime.mjs`
- `apps/vscode/scripts/sandbox-smoke.ts`
- `apps/vscode/scripts/turn-smoke.ts`
- `apps/vscode/src/host/bridge.ts`
- `apps/vscode/src/host/companion-bridge.ts`
- `apps/vscode/src/host/office.ts`
- `apps/vscode/src/webview/main.ts`
- `apps/vscode/tests/office.spec.ts`
- `packages/boot/app-boot/src/profile.ts`
- `packages/boot/plugin-manager/tests/manager.spec.ts`
- `packages/boot/plugin-manager/tests/operations.spec.ts`
- `packages/boot/plugin-manager/tests/package-reload.spec.ts`
- `packages/boot/plugin-manager/tests/tools.spec.ts`
- `packages/boot/plugin-market/tests/market.spec.ts`
- `packages/bundle/base/cordis.patch.yml`
- `packages/client/ui-plugin-manager/src/client/locales.ts`
- `packages/client/ui-plugin-manager/src/client/PluginManagerPage.module.css`
- `packages/client/ui-plugin-manager/src/client/PluginManagerPage.tsx`
- `packages/client/ui-plugin-manager/tests/browser-plugin.client.spec.tsx`
- `packages/client/ui-plugin-manager/tests/components.client.spec.tsx`
- `packages/client/ui-plugin-manager/tests/header-scroll.client.spec.ts`
- `packages/client/ui-plugin-manager/tests/manager-store.client.spec.ts`
- `packages/client/ui-plugin-market/src/client/DiscoverSection.module.css`
- `packages/client/ui-plugin-market/src/client/locales.ts`
- `packages/compaction/compaction-basic/src/index.ts`
- `packages/compaction/compaction/src/index.ts`
- `packages/session/session-persistence-jsonl/src/index.ts`
- `packages/session/session-persistence-jsonl/src/win32.ts`
- `packages/workspace/workspace/src/spec.ts`
- `packages/workspace/workspace/src/index.ts`
- `packages/storage/storage-domain/src/spec.ts`
- `packages/storage/storage-domain/src/index.ts`
- `packages/api/session-controller/src/agent.ts`
- `packages/client/ui-conversation/src/client/skeleton/InputBar.tsx`
- `packages/client/ui-model-selection/src/client/index.ts`
- `packages/client/ui-model-selection/src/client/ModelSelect.tsx`
- `packages/client/ui-conversation/src/client/locales.ts`
- `packages/client/ui-model-selection/src/client/locales.ts`
- `packages/client/ui-primitives/src/DetailDocument.tsx`
- `packages/client/ui-settings-models/src/client/index.ts`
- `packages/client/ui-settings-models/src/onboarding-config.ts`
- `packages/client/ui-settings-models/src/index.ts`
- `packages/client/ui-settings-account/src/client/index.ts`
- `@deepseek-ai/dsh-account-controller`（源码已随版本移除）
- `packages/llm/llm-pi-ai/src/config.ts`
- `packages/client/ui-settings-models/src/client/DeepSeekOnboardingDialog.tsx`
- `packages/bundle/web-app/cordis.patch.yml`
- `packages/client/ui-settings-models/src/client/ModelListEditor.tsx`
- `packages/client/modules/src/client/system.ts`
- `packages/client/tsdown.client.ts`
- `packages/client/ui-settings-models/src/client/ProviderEditor.tsx`
- `packages/client/ui-settings-models/src/client/ModelsSection.tsx`
- `packages/client/ui-settings-models/src/client/ModelRow.tsx`
- `packages/client/ui-settings-models/tests/model-list-catalog.client.spec.tsx`
- `packages/credentials/credentials-local/src/index.ts`
