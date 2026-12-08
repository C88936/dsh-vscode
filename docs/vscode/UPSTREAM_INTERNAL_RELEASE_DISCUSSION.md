# Upstream DSH and internal VS Code release discussion

Status: shelved at the user's request, 2026-11-16 (Asia/Shanghai). Retained as discussion only. This is the second workstream; the first is [runtime composition and VS Code adaptation](RUNTIME_COMPOSITION_REVIEW.md). No implementation, upstream merge, internal publication, scheduler restart or update installation is authorized by this document. Do not resume this workstream without a new user instruction.

## Purpose

Treat upstream DSH updates and upgrades for LAN colleagues as one release workflow: select an upstream revision, adapt the VS Code integration, prepare a fixed standalone VSIX, qualify that artifact, distribute it internally, and support its use. Colleagues install a product version; they do not synchronize DSH source, install pnpm, or choose a runtime version themselves.

The likely initial solution is maintainer-led upstream integration plus manual installation of versioned VSIX files from an existing internal location. Automatic updates and a private marketplace are later options, not prerequisites for a useful first release.

## What already exists

| Local evidence | What it provides | What remains unresolved |
| --- | --- | --- |
| [Extension manifest](../../apps/vscode/package.json) declares extension identity, version `0.0.0`, and a DSH runtime range | A place for a distinct internal product version and compatibility declaration | No established internal release numbering or distribution channel |
| [Release script](../../apps/vscode/scripts/package-release.mjs) packages a standalone VSIX and writes its hash and embedded-runtime facts | A reusable artifact-generation mechanism | Current artifact/record correspondence and a complete reproducible internal release have not been qualified |
| Managed companion and packaged Node/runtime | A fixed application runtime independent of Electron's Node | VS Code changes can still affect extension APIs and Webview behavior |
| Separate extension storage and SecretStorage are described by current deployment docs | Existing storage ownership mechanisms | Upgrade, profile reconciliation and rollback behavior need targeted evidence |
| This directory is not recognized as a Git checkout in earlier commands; this turn found no `.git` item | The source tree is available | Upstream identity and local change history must be established before a real merge strategy is selected |
| [DEPLOY.md](DEPLOY.md) still describes separately replacing runtime and configuring its path | Historical operator instructions | Those instructions do not match the single-managed-VSIX target and need revision when that release flow is implemented |

These observations do not establish that an automatic updater, private registry or internal software-distribution service already exists.

## Suggested end-to-end workflow

1. A maintainer selects a specific upstream DSH tag or revision because it provides useful changes or fixes. Do not follow every upstream commit automatically. Review upstream release and migration notes relevant to the chosen transition.
2. Bring that source revision and its required dependencies into the approved build environment. An internet-connected preparation machine and controlled import into the LAN are one possible arrangement; an existing approved mirror is another. Do not assume colleagues' machines or the internal build host can reach public services.
3. Compare the chosen revision with the previous imported upstream baseline and reconcile the local VS Code adaptations. Keep the full DSH base; concentrate custom changes in the extension, its providers and composition, with a short record of necessary upstream-package edits.
4. Build a candidate using a fixed source revision, lockfile, Node version and target platform. Create one versioned Windows x64 standalone VSIX and a release record. A lockfile alone is insufficient for offline building: imported dependencies must include required native binaries and installation/build assets, and build-only downloads must be accounted for.
5. Qualify the changed integration paths using the actual candidate. Include first install and upgrade from the currently deployed version. Record source/runtime identities and executed checks; do not re-run a generic survey of DSH features.
6. Pilot with a small group before broad distribution. Publish the approved immutable artifact, digest, release notes, supported VS Code/Windows versions and any data-migration instructions at a trusted internal location. A file's digest helps identify matching bytes; trust in publication must come from the controlled source, not from a digest beside an untrusted file.
7. Colleagues install that newer VSIX through the supported VS Code mechanism and follow its normal reload/restart flow. They do not update runtime files under a running companion. Retain the previous release and its support notes for recovery decisions.

Initially this workflow can be manual. Automate repeated preparation, build, record generation and integration checks as their inputs become stable; keep upstream revision selection and approval to distribute explicit.

## Source tracking options

| Approach | Suitability | Cost |
| --- | --- | --- |
| Upstream-tracking Git fork with a maintained VS Code branch | Preferred if upstream history and company hosting/import are available | Merge conflicts and upstream changes still require a maintainer |
| Versioned upstream snapshots plus a recorded local change set | Workable if only approved source imports are possible | Harder comparisons; a precise baseline and replayable modifications are essential |
| Replacing the working directory with each downloaded upstream tree | Not recommended | Risks losing adaptations and leaves the origin of changes unclear |

Before implementation, identify the upstream revision behind the current tree and retain the current local work. Do not invent a baseline from a matching version string or reset the current directory. Establish a baseline by comparing with the actual upstream source and record unresolved differences. Subsequent imports should preserve enough history to explain which changes are upstream and which are local.

Avoid copying the entire Web composition into a permanently independent fork merely to simplify the first release. Prefer a small VS Code-owned layer over reusable DSH bundles. Where current packaging requires editing a dependency manifest, make that change explicit and reproducible so the next upstream integration can account for it.

## Internal version and artifact ownership

Use an independently increasing extension product version. For example, two internal releases can use the same DSH revision while one fixes the VS Code bridge. Conversely, a DSH update can require a new internal version even if the extension UI looks unchanged. Preserve a stable publisher/name for the same internal product so updates continue to target that product; decide the internal identity before broad deployment.

A release record should identify the internal version, upstream revision and DSH version, local source revision or change-set identifier, Node version, target platform, VSIX file and digest, tested VS Code versions, and any upgrade constraints. This extends the existing release mechanism rather than creating another runtime configuration source. The runtime range is a compatibility declaration, not evidence that the integration works.

The initial proposal updates Node and DSH together with the VSIX. Independent runtime hot updates would add another compatibility, rollback and process-lifecycle problem; there is no demonstrated need to introduce that here.

## Distribution choices

| Choice | Experience for colleagues | Recommendation |
| --- | --- | --- |
| Existing internal shared folder or download page with versioned VSIX files | Download and install the newer file when notified through existing channels | Start here; no new server or updater is required |
| Existing company software-management platform | IT distributes the approved VSIX using supported tooling | Prefer it if it already supports the actual VS Code installation setup |
| Optional extension update notification reading a small internal release index | The extension tells users a version is available and where to obtain it | Consider later; endpoint, authentication, proxy and offline behavior must be defined |
| Automatic installation or private extension source | More convenient at scale | Separate feasibility work against supported VS Code mechanisms and company infrastructure; do not assume a regular VSIX can silently update itself |

A normal manually delivered VSIX does not by itself establish an automatic update channel. Do not build a private marketplace to solve a problem that versioned downloads can initially handle. Notifications to colleagues are a distribution-process option; this document does not authorize sending messages.

## Data, plugins and recovery

An extension update must preserve user sessions, generated documents, credentials and separately installed plugins. Keep user-owned content outside the extension installation. Reconcile application-owned profile entries and client assets using DSH's existing mechanisms, including the first workstream's removal of voice and the right pane. Do not reset the profile to make an upgrade appear successful.

Record which user-installed plugin versions are supported with each internal DSH release. Initially a maintained compatibility list and a clear diagnostic are sufficient. Do not silently upgrade every plugin alongside the VSIX or guarantee compatibility from the DSH version string alone. Complete LAN plugin installation is a separate workstream, but this release workflow must preserve its directories and account for its compatibility requirements.

Rollback has two cases. If no incompatible data transition occurred, reinstalling a supported previous VSIX may be sufficient, subject to profile/plugin compatibility. If an upgrade migrated durable data, an old runtime may not support it; recovery needs a compatible runtime or the relevant pre-upgrade backup. Never promise universal downgrade or delete new Session generations. Pilot upgrades on isolated copies first, and disclose the actual recovery limit before wider deployment.

## What is difficult, and what can stay simple

| Concern | Actual difficulty | Initial treatment |
| --- | --- | --- |
| Getting a new VSIX to colleagues | Relatively small once packaging is reliable | Versioned internal files and manual installation |
| Preserving VS Code adaptations across DSH revisions | Main ongoing engineering cost | Small local change set, pinned upstream baseline, targeted compatibility work |
| Fully offline reproducible builds | Dependency/native assets may be missing despite a lockfile | Prepare and qualify the complete build inputs on the maintainer side |
| Data and plugin transitions | Failures may appear only on existing installations | Pilot from the deployed version with preserved data copies |
| Silent automatic updates | Depends on VS Code and internal infrastructure | Defer until a real operational need justifies it |

No reliable effort estimate is possible before the local source delta and company distribution facilities are known. The problem becomes manageable when source integration and artifact distribution are connected but owned by a maintainer, while colleagues only consume approved releases.

## Decisions still open

- The approved upstream source/import path and whether an internal Git service is available.
- Where maintainers build, and how dependencies/native assets enter that environment.
- The existing internal download or software-distribution location and who controls publication.
- Whether manual installation is sufficient initially; automatic installation is not assumed.
- The internal product identity, supported VS Code versions and actual number of users/installations.

These questions do not block discussion and are not a request to configure infrastructure now. Future implementation should resolve only the inputs needed for its selected phase.

## Next discussion outcome

Agree on an initial maintainer-led workflow: pinned upstream revision, one internal versioned standalone VSIX, pilot upgrades, and an existing internal download location. Then inspect the local adaptation delta and specify the minimal scripts/records to reuse or change. Do not start with a new updater or marketplace. The first workstream remains paused for implementation as well.

This turn created the discussion document and updated its navigation and handoff. It did not change product code, install dependencies, access upstream repositories, run product checks, import source, publish files externally, or change automation.
