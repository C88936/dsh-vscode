# VS Code runtime composition review

Reference: focused local-code and packaged-artifact research, 2026-11-16. Findings describe the current checkout and VSIX; proposed changes are not implemented.

## Implementation status (later 2026-11-16 turn)

The user authorized solving the tasks below. Implemented and verified: a VS Code-owned runtime deploy root that excludes the CLI launcher and voice input while keeping the other optional bundles switched off; qualified win32-x64 payload selection (debug symbols and foreign prebuilds) with required-file, license, and foreign-payload validation; a launcher-free release version source; stored-profile cleanup limited to the retired voice bundle; an Office overlay that mounts `dsh-skill-office` with the LibreOffice Kit CLI, plus the optional authoring payload when present; and a client resource-opening seam. The carrier hooks open conversation file links, references, and skill links in the VS Code editor at their line, route external HTTP(S) links to the system browser, and let the right Sidebar register no seats; the preview-only rows and the preview-only Office converter are disabled. The runtime boot, settings, workspace binding, Office skill listing/loading, refusals for non-file addresses, and a fresh installed-VS-Code activation through the packaged companion and webview were exercised. The installed profile selects only the base and Web bundles, writes the Office overlay with packaged paths, materializes the composed client bundles, and contains no voice selection. Driving the installed webview over CDP opened a file at the requested line and showed the unsupported-resource warning; no right-pane markers were present. The first launch exposed a DeepSeek account/API-key dialog because the VS Code bridge skipped the `webserver/index-inject` rows; the bridge now emits that table and the composition disables the account surface and credential onboarding, so the dialog no longer renders and the custom OpenAI-compatible provider settings apply. A direct `openDiff` request opened one native diff editor whose sides were the supplied historical and current text served from read-only virtual documents.

Still open: the optional primary runtime payload for Office authoring; an interactive external-link check; and a changed-file card click from a recorded turn. An upgrade from an existing profile was exercised: a seeded voice selection was removed from the stored profile with `removed retired profile bundle` in the log while the shell still loaded. [READINESS_HANDOFF.md](READINESS_HANDOFF.md) records the commands, measurements, limits, and next actions.

## Development instructions: confirmed scope

Updated 2026-11-16. This section takes precedence over the earlier research recommendations below. The current agent is tasked only with recording decisions and directing subsequent development; this turn authorizes no product implementation, publication or automation restart. The implementation status above records the later authorized turn; keep the development sequence below as the scope of record.

### Required product behavior

1. Keep Office generation, editing workflows, rendering and export capabilities supplied by DSH Office skills. Removing the DSH document-preview sidebar must not remove those capabilities or their required assets and LibreOffice runtime. Do not promise removal of the 182.03 MiB engine while these skills need it.
2. Remove the DSH right-sidebar presentation from the VS Code product. File links and file references in the main conversation open native VS Code editors; changed-file cards remain useful and open files or native diffs. Preserve line coordinates and DSH's actual before/after comparison content where supplied. Nontext generated documents use the suitable VS Code or operating-system opener with a visible error if unavailable; do not pretend VS Code includes every Office editor.
3. Remove voice input and its exclusive bundle, client/API/provider and native dependencies from the VS Code distribution. Remove unavailable voice UI entries. Do not treat this as permission to remove other experimental features or the general plugin ecosystem.
4. Package Windows x64 assets only and correct demonstrated duplicate deployment. Preserve Windows 10 helpers, native execution backends, distinct required versions, license files and copyright notices. PDB and ARM64 size categories overlap; report measured candidate savings, not summed estimates.
5. Reuse DSH services, lifecycle, sessions, tools and plugin management. Evaluate only VS Code composition and adaptation differences. Keep upstream changes narrow and maintainable; upstream update and internal colleague upgrade form one release lifecycle.

### Office delivery decision

The confirmed requirement is capability retention. Recommended implementation for the current reduction is to keep Office skills bundled and working. The user asks whether Office can later be installed and enabled through the existing DSH plugin platform; this is a delivery option to assess, not authorization to remove Office now or build another marketplace.

The inspected `dsh-skill-office` package is a Cordis plugin, declares LibreOffice as a dependency and contains skill assets, but has no `dsh.bundle.patch` declaration. It is not identified in the inspected ordinary optional/on-demand bundle list as an installable Office bundle. Do not promise that installing this package in the current UI automatically activates its skill provider. Inspect the existing installer and activation mechanism before choosing the smallest compatible packaging approach.

If a later task selects on-demand Office, prefer a thin DSH bundle that depends on the existing Office plugin and inserts its Loader row, using existing installation/enable/disable/uninstall mechanisms. Supply the complete dependency closure, skill assets and Windows x64 native engine through the selected internal source. Provide accurate unavailable/installed/enabled states and follow the existing restart behavior. Installing and enabling must make Office skills discoverable and executable from VS Code; disabling and uninstalling must not delete generated user files. The coding-only artifact must cease declaring the heavy dependency through every relevant path for this to reduce its size. Users who install Office will still consume that space.

Do not split Office now merely for base-package size: internal plugin distribution is not yet qualified, and this would add installation and support work. First complete the confirmed removal and packaging adjustments with Office retained; evaluate on-demand packaging together with internal plugin delivery later.

### Implementation sequence for the next developer

1. Read root AGENTS.md, the handoff and this section. Inspect the existing client resource/opening extension points. Chat, references and deliverables currently require `sidebarRight`; implement or adapt native opening before removing that dependency. The `/open` command alone is not sufficient. Use a narrowly owned adapter or minimal shared seam where needed, not an inert sidebar compatibility stub or duplicated chat implementation.
2. Remove right-pane UI registration and preview-only consumers from the VS Code composition. Keep the general navigation/sidebar, sessions, settings, attachments, changed-file summaries and plugin management. Remove `office-to-pdf` only after confirming its service has no remaining consumer in this composition; retain `dsh-skill-office` and its engine regardless. A hidden pane alone is not dependency pruning.
3. Remove voice and its exclusive dependencies from the distribution. Account for transitive retention through the existing CLI and Web package manifests. Use a maintained VS Code composition/deployment strategy; do not silently falsify the installed CLI manifest or bypass the supported `dsh` launch model.
4. Apply qualified Windows x64 asset selection and dependency deduplication in the reproducible packaging pipeline, then update affected README/configuration descriptions. Do not manually delete source or runtime files to manufacture a smaller artifact. Keep current user data and sessions untouched.
5. Verify affected VS Code paths from the candidate installed/extracted artifact: ordinary file links, referenced-file links, changed-file cards, native diffs, missing-file errors, voice absence and absence of a right pane. Run one targeted Office generation/render/export path inside the VS Code runtime to detect packaging/activation loss, not a generic DSH Office capability benchmark. Verify the terminal path affected by native pruning and package resolution affected by deduplication.
6. Run repository-required focused checks for changed code and snapshots, including build:check after the latest relevant build:artifacts when required by root instructions. Report archive size, uncompressed entry bytes, file count, actual removed packages, retained Office capability and license deliverables. Record checks actually run and unresolved limits in the handoff; do not claim unrelated DSH behavior was qualified.

Do not publish, sign, upload, modify real user sessions, or resume paused scheduled work as part of these instructions.

### Additional integration details to preserve

The current chat opener resolves relative links using the selected session and its current working-directory projection; the VS Code `/open` helper instead uses the first workspace folder and accepts no line coordinate. Preserve the chat's session-relative interpretation when adapting its opener. Carry a resolved resource identity and navigation coordinate through the existing bridge rather than reinterpreting every path under workspaceFolders[0]. Cover spaces, Chinese characters, absolute Windows paths and sessions in different folders. Distinguish actual files from DSH resource/attachment identifiers before invoking native open APIs; report unavailable resources without opening an unrelated path.

Native diff needs the before/after content of the selected DSH change. Do not substitute an unrelated current Git diff or current disk bytes for an older turn. Use read-only virtual comparison documents when needed, preserve unsaved editor content, and label unavailable historical content rather than manufacturing a comparison. Opening a file, preview or comparison must not save or overwrite the user's buffer.

Removing the browser pane must also redirect ordinary external links through the appropriate VS Code host opener. Chat currently chooses sidebar browser navigation or window.open; retaining the old preference can leave a dead branch after pane removal. File opening, generated binary documents and ordinary external URLs require explicit handling, not a single openTextDocument call for all targets.

Qualify both a fresh extension profile and an upgrade from the existing profile. Generated profile layers, enabled bundles, built client rosters and materialized Webview bundles may retain removed voice/sidebar entries. Use the existing profile and client-bundle lifecycle to update application-owned entries and invalidate obsolete assets; preserve user plugins, configuration and sessions. Do not add a second cache/upgrade system or reset all user storage. These are migration cases to verify, not confirmed current defects.

## Updated product decisions and dependency findings

The user accepts Windows x64 asset selection and correction of duplicate deployment. The VS Code product does not need the DSH right sidebar: main-conversation file links must open the native editor. Voice is explicitly unnecessary and may be removed. These decisions supersede the earlier recommendation to retain all current Web presentation features. Upstream synchronization and colleagues' upgrades are one internal release workflow.

The existing editor provider implements `/open <path>` only. The chat client's `apply.ts`, reference client, and deliverables client still inject `sidebarRight`; deliverables also registers sidebar change-review tabs. Removing the right-sidebar row before adapting these consumers may prevent plugin activation or break file links. First route file, line navigation and change review through native editor/diff APIs using DSH extension points where available; where none exists, introduce the smallest maintained client adaptation. Preserve conversation file references, changed-file cards, sessions, settings and plugin management. Do not replace the entire sidebar service with a no-op compatibility implementation.

Candidate removals after native opening is connected: `dsh-client-ui-sidebar-documentpreview`, `dsh-client-ui-sidebar-files`, `dsh-client-ui-sidebar-terminal`, `dsh-client-ui-sidebar-browser`, `dsh-client-ui-sidebar-right`, and `dsh-office-to-pdf`. The generic `dsh-client-ui-sidebar` owns other navigation and must not be deleted merely because its name contains sidebar. Removing the terminal pane does not authorize removing the shell/terminal backend or node-pty; removing the browser pane does not by itself authorize removing browser/computer tools.

The voice bundle directly brings speech-to-text service/provider/API/client packages and SenseVoice's sherpa runtime. It can be removed from the VS Code distribution, along with its UI availability entries, without assuming other experimental bundles are unwanted. Base/Web/CLI dependency declarations must be addressed in the selected distribution; disabling loader rows alone is insufficient.

Removing `office-to-pdf` eliminates a preview consumer, but `dsh-skill-office` independently depends on LibreOffice kit. Office authoring/rendering is now confirmed to remain available. Keep its engine and assets; removing the preview does not free the full 182.03 MiB engine. The custom VS Code composition must avoid mutating the global Web product merely to reduce this distribution.

Additional candidates for a scoped decision are unused Web listener/startup and external-app handoff components, and developer Inspector. Some connection services still use Web startup configuration, so remove transport dependencies only after replacing their required metadata. These are candidates, not authorization to remove all optional bundles, MCP, LSP, subagents or provider SDKs.

## License observations

The repository LICENSE is MIT. All 270 inspected top-level `dsh`/`dsh-*` installed manifests declare MIT, including the sidebar packages. This establishes manifest declarations only; it does not certify embedded assets, bundled third-party code, native libraries, nested dependencies or the full VSIX as MIT-only.

| Installed component | Declared license |
| --- | --- |
| node-pty | MIT |
| LibreOffice kit and win32-x64 engine | MPL-2.0 |
| sherpa-onnx node and Windows runtime | Apache-2.0 |
| Sharp Windows native package | Apache-2.0 AND LGPL-3.0-or-later |
| OpenAI SDK, Google SDK, OpenTelemetry semantic conventions | Apache-2.0 |
| Anthropic SDK | MIT |

These declarations were read from the installed version manifests. The [LibreOffice publisher](https://www.libreoffice.org/licenses/) also identifies MPL-2.0 and states that embedded components have additional licenses. The user has clarified that the product is not MIT-only. Evaluate actual redistribution obligations without automatically rejecting non-MIT components; preserve license and attribution files during all pruning. Package declarations alone do not establish complete bundled-license compliance.

This follow-up reads native-editor and relevant client consumers, Web composition entries, and selected installed license manifests. No product implementation, installation or runtime behavior checks ran.

## Scope and decision

Evaluate the DSH composition delivered inside VS Code. Reuse DSH services, plugin management, client modules, and supported launch mechanisms. Do not revalidate generic DSH behavior or build another agent runtime. Upstream integration and distribution to LAN colleagues form one delivery lifecycle, addressed separately from this runtime investigation.

Retain the current DSH base and Web bundles as the initial functional baseline. First reduce packaging overhead without removing capabilities. A VS Code-specific deployment manifest is useful for ownership and reproducibility, but cannot alone eliminate dependencies that the DSH launcher or Web bundle still declares. A leaner feature distribution needs an explicit bundle decision and matching dependency declarations.

## Local evidence

| Observation | Evidence and implication |
| --- | --- |
| VSIX is 239,129,430 bytes, approximately 228.05 MiB | Read the archive on disk; its 38,986 entries total 709,878,082 uncompressed bytes, approximately 677.0 MiB. This is archive entry length, not filesystem allocated size. |
| Deployment targets the Python closure | [Preparation script](../../apps/vscode/scripts/prepare-standalone-runtime.mjs) deploys `dsh-python-runtime-closure` with production, offline, frozen-lockfile and hoisted settings, then copies the deployed tree. |
| Python distribution files reach the VSIX | The runtime archive root contains `hatch_build.py`, `pyproject.toml`, `runtime-bootstrap.mjs` and Python runtime documentation. These are packaging carryover; their removal alone offers little space. |
| Web activation uses base and Web bundles | [Boot](../../apps/vscode/src/host/boot.ts) initializes the Web template; [templates](../../packages/util/official-bundles/src/bundles.ts) select `dsh-base` and `dsh-web-app`. The [overlay](../../apps/vscode/profile/vscode.patch.yml) disables HTTP and HMR rows. Disabled rows do not remove package dependencies. |
| Launcher keeps optional capabilities reachable | [CLI manifest](../../apps/cli/package.json) directly depends on Office skills, voice input, Inspector and other optional bundles. The [Python closure](../../python/sdk-runtime/package.json) itself depends on this launcher. A new deploy root retaining that launcher inherits those dependencies. |
| Office conversion has a current application use | [Web composition](../../packages/bundle/web-app/cordis.patch.yml) declares `office-to-pdf` and document preview. The converter's former manifest and [Office skills](../../packages/skill/skill-office/package.json) both depend on LibreOffice kit. Removing Office skills alone will not remove the converter's engine. |
| Resolution uses declared package graphs | [App boot](../../packages/boot/app-boot/src/profile.ts) traverses dependencies, peers and optional dependencies from the installation manifest. A startup trace alone is insufficient to derive the runtime closure. |

Selected top-level runtime package subtrees measured from VSIX metadata:

| Subtree | Uncompressed MiB | Interpretation |
| --- | ---: | --- |
| LibreOffice Windows x64 | 182.03 | Current Office preview/conversion capability; not classified as waste. |
| `@deepseek-ai/dsh` including its nested dependencies | 108.18 | 108.11 MiB is nested node_modules; not all demonstrated duplicates. |
| `node-pty` | 26.75 | Includes 19.82 MiB PDB files and 12.58 MiB paths containing arm64; these sets overlap. |
| `sherpa-onnx-win-x64` | 22.37 | Voice native runtime; optional bundle is declared by the launcher. |
| Sharp Windows x64 | 18.89 | Image native runtime; retain pending a specific feature-use determination. |
| OpenAI SDK | 17.62 | Provider capability cost; do not remove a provider library solely because the current endpoint is private. |
| Document preview client | 14.19 | Mostly PDF and Excel client chunks; moving to VS Code previews would change behavior and require integration work. |

Within the nested DSH dependency directory, 4,051 files totaling 46.16 MiB have an equally sized file at the corresponding top-level relative path. These are duplicate candidates only; bytes, versions, peer environments and module identity have not been compared. Do not claim 108 MiB recoverable or remove the nested tree wholesale.

## Proposed method

1. Establish a VS Code-owned deploy manifest, following the existing dependency-only workspace pattern. Keep the real DSH launcher, base and Web bundles and adapter imports explicit. Use the existing deploy pipeline and lockfile; do not copy the Python project's nonruntime files. This makes the packaging owner clear, but is not presented as a large size saving.
2. Correct selected packaging overhead. Qualify omission of node-pty PDBs and ARM64 assets for the Windows x64 target against its runtime path selection; retain Win10 x64 ConPTY helpers and required licenses. Resolve duplicate candidates through package versions and peer environments, then prefer a corrected deployment layout over manual deletion. Preserve distinct versions and required service identities.
3. Compare the candidate archive with the baseline. Report compressed bytes, entry lengths, file count and capability changes. Verify package resolution and affected VS Code companion/terminal/client paths from an extracted directory outside the checkout. No general DSH benchmark or full test suite is required by this proposal.
4. Decide heavy capability changes separately, with explicit user-visible costs. Retain Office conversion in the first candidate because the current client uses it. If it is later removed from the base product, address both converter and skill dependency paths and the UI that offers them. A bundled-but-disabled voice plugin still costs space; moving it out requires an internal installation path and accurate plugin availability presentation. No automatic conversion of every optional bundle into an offline add-on is proposed.

Do not remove the DSH launcher merely to evade its dependencies: the repository requires supported `dsh` profile launches, and the existing release checks identify that launcher as the runtime. A smaller launcher distribution requires a deliberate maintained change to its dependency composition and release identity, not a silently rewritten package manifest or direct package-bin escape. Prefer upstream-supported composition improvements when available; this review has not checked remote upstream changes.

## Change locations and limits

Likely implementation owners are a dependency-only manifest under the existing `apps/*` workspace, `prepare-standalone-runtime.mjs`, packaging validation in `package-vsix.mjs`, and affected deployment documentation. Leave global Web/base manifests intact for packaging-only reductions. Changing the actual feature set may require a dedicated bundle and loader-visible manifest declarations; record that separately rather than duplicating the entire Web patch.

The first candidate should preserve current features and demonstrate reduced physical overhead. No final size target or savings total is supported yet. Package subtree values overlap when native/debug categories are combined, and the compressed saving cannot be inferred directly from uncompressed bytes.

## Work performed and open work

Read the listed manifests, profile and preparation code; inspected current VSIX central-directory entries for selected package sizes, nested layout, and platform/debug assets. No runtime was launched, dependencies installed, binaries removed, source implementation changed, or VSIX repackaged. Byte-level deduplication, candidate deployment and installed VS Code behavior remain unverified.
