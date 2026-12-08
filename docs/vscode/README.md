# DSH for VS Code — product documents

This directory is the single entry for the VS Code product built on this DSH fork. It deliberately contains no legacy-project runtime plan and no copied legacy-project implementation backlog.

## Documents

| Document | Purpose |
| --- | --- |
| [UPSTREAM_PATCH_AUDIT.md](UPSTREAM_PATCH_AUDIT.md) | Current release anchors, full-tree divergence evidence, and checks for the next upstream import |
| [FORK_DIVERGENCE.md](FORK_DIVERGENCE.md) | What this fork changes against upstream DSH: version anchors, diff inventory, VSIX versus `dsh.exe` runtime composition, and the upstream-merge playbook |
| [UPSTREAM_DIFF.md](UPSTREAM_DIFF.md) | Historical alpha.2 to alpha.3 comparison and merge rehearsal |
| [UPSTREAM_EDITS.md](UPSTREAM_EDITS.md) | Every modification this fork makes inside upstream DSH source, grouped as carrier-only, general capability, global UI/behaviour, and restored upstream-deleted code, with a quality verdict per group |
| [EXTRA_CODE_MAP.md](EXTRA_CODE_MAP.md) | Feature-first map of every fork-owned package, restored file, and upstream-source patch: what each one implements, which action the next upstream import needs, and which test proves it |
| [feature-inventory.yml](feature-inventory.yml) | Machine-readable version of the map: features with code paths, type, per-import action, verification and exit, for agents and tooling |
| [next-steps.yml](next-steps.yml) | Machine-readable remaining-work list with priorities, dependencies, acceptance and commands |
| [ALPHA4_ACCEPTANCE.md](ALPHA4_ACCEPTANCE.md) | Local acceptance of the alpha.4 tree: baseline identity, delta against the release, the 22-feature check, command evidence, uncovered items and the build assets that must be preserved |
| [DIVERGENCE_POLICY.md](DIVERGENCE_POLICY.md) | Change taxonomy (localisation, carrier, upstreamable, process residue, restored code, build), the per-category merge order, the ledger and gate that keep `packages/**` from growing, and the debt budget |
| [MERGE_PLAN.md](MERGE_PLAN.md) | Generated merge plan for the next upstream tag: every unmerged path with its ledger category and the resolution rule that category prescribes |
| [USER_GUIDE.md](USER_GUIDE.md) | DSH introduction plus what the company build includes: packaging and runtime, model route, encoding reader, compaction values, plugins (memory, shell guard), UI, native diff, updates, commands and settings |
| [WHAT_WE_DID.md](WHAT_WE_DID.md) | User-facing list of what this fork improves on upstream DSH, the deployment prerequisites, verification status and known limitations |
| [Implementation handoff](IMPLEMENTATION_HANDOFF_2026_11_19.md) | Intranet updates, selective upstream fixes, and the encoded source tools bundle |
| [INTRANET_UPDATE.md](INTRANET_UPDATE.md) | Intranet update feed, publish order, trust model, first rollout, rollback and the two-VSIX acceptance checklist |
| [ENCODED_SOURCE.md](ENCODED_SOURCE.md) | Optional offline bundle: encoding-aware `read`/`grep` for a mixed VB6/C# workspace, install and acceptance walkthrough |
| [UPSTREAM_BACKPORTS_2026_11_19.md](UPSTREAM_BACKPORTS_2026_11_19.md) | Four selective upstream fixes ported onto the 0.1.0 / DSH 0.2.2-alpha.2 baseline, with premises, tests and remaining risk |
| [QA_0_1_0.md](QA_0_1_0.md) | Final 0.1.0 Windows acceptance checklist and independent execution evidence |
| [TASK1_ACCEPTANCE.md](TASK1_ACCEPTANCE.md) | Workstream-one acceptance: current artifact evidence, incomplete Office delivery and native-opening/diff follow-up |
| [RUNTIME_COMPOSITION_REVIEW.md](RUNTIME_COMPOSITION_REVIEW.md) | Workstream one: confirmed runtime composition and VS Code adaptation instructions; implementation paused |
| [UPSTREAM_INTERNAL_RELEASE_DISCUSSION.md](UPSTREAM_INTERNAL_RELEASE_DISCUSSION.md) | Workstream two: upstream/internal upgrade discussion, shelved at the user's request |
| [INTRANET_PLUGIN_ECOSYSTEM_REVIEW.md](INTRANET_PLUGIN_ECOSYSTEM_REVIEW.md) | Workstream four: intranet DSH ecosystem use inside VS Code, existing mechanisms, gaps and implementation options; research only |
| [C9_C10_IMPLEMENTATION_PLAN.md](C9_C10_IMPLEMENTATION_PLAN.md) | C9/C10 fixed requirement table, acceptance cases and the shared-backend design |
| [C9_C10_DEVELOPMENT.md](C9_C10_DEVELOPMENT.md) | C9/C10 implementation progress: settled decisions, milestones, per-round evidence and next actions |
| [C1_C25_PRODUCT_ACCEPTANCE.md](C1_C25_PRODUCT_ACCEPTANCE.md) | Current product acceptance: all 25 verdicts, independently reproduced shared-workspace gap, test results and developer decisions |
| [C1_C25_ACCEPTANCE.md](C1_C25_ACCEPTANCE.md) | Unified acceptance of current C1–C25 source and candidate VSIX, independent checks, remaining work and implementation steps |
| [C1_C25_DEVELOPMENT_ROUND1.md](C1_C25_DEVELOPMENT_ROUND1.md) | Round one implementation: R5 transport closure, R7 body cancellation, R6 asset fail-fast and configurable limits, with tests and real-gateway evidence |
| [C1_C25_DEVELOPMENT_ROUND2.md](C1_C25_DEVELOPMENT_ROUND2.md) | Round two implementation: R2.3 content-bound prepared fingerprint and R2.5 candidate management-row pre-check, with tests |
| [C1_C25_DEVELOPMENT_ROUND3.md](C1_C25_DEVELOPMENT_ROUND3.md) | Round three implementation: R4.1 effective-layer settings write with read-back and R4.4 optional-key credential state |
| [C1_C25_DEVELOPMENT_ROUND4.md](C1_C25_DEVELOPMENT_ROUND4.md) | Round four implementation: R2.1 separate store and loadable verdicts from the metadata-only offline proof |
| [C1_C25_DEVELOPMENT_ROUND5.md](C1_C25_DEVELOPMENT_ROUND5.md) | Round five implementation: R6.4 package-asset enumeration failures are reported instead of an empty asset list |
| [C1_C25_DEVELOPMENT_ROUND6.md](C1_C25_DEVELOPMENT_ROUND6.md) | Round six implementation: R4.5 endpoint change clears the previous model selection and asks for discovery |
| [C1_C25_DEVELOPMENT_ROUND7.md](C1_C25_DEVELOPMENT_ROUND7.md) | Round seven implementation: R1.1 companion activity query and unknown-work restart refusal |
| [C1_C25_DEVELOPMENT_ROUND8.md](C1_C25_DEVELOPMENT_ROUND8.md) | Round eight implementation: R1.2 second activity check inside the host immediately before stopping |
| [C1_C25_DEVELOPMENT_ROUND9.md](C1_C25_DEVELOPMENT_ROUND9.md) | Round nine implementation: R2.6 host-provided dependencies must resolve inside the installation |
| [C1_C25_DEVELOPMENT_ROUND11.md](C1_C25_DEVELOPMENT_ROUND11.md) | Round eleven implementation: R3.2 repair failures name the recorded local or Git specifier |
| [C1_C25_DEVELOPMENT_ROUND12.md](C1_C25_DEVELOPMENT_ROUND12.md) | Round twelve: R8 aggregate build, standalone runtime, rebuilt candidate VSIX and its unpacked smoke |
| [C1_C25_DEVELOPMENT_ROUND13.md](C1_C25_DEVELOPMENT_ROUND13.md) | Round thirteen: R5.3 upload body-reader cancellation fix and the re-packaged candidate |
| [C1_C25_DEVELOPMENT_ROUND15.md](C1_C25_DEVELOPMENT_ROUND15.md) | Round fifteen: R4.3 placeholder inference gate inserted by the provider overlay, with a real-composition boot smoke |
| [C1_C25_DEVELOPMENT_ROUND16.md](C1_C25_DEVELOPMENT_ROUND16.md) | Round sixteen: R4.2 mock-gateway integration covering discovery, explicit choice, effective value, overlay and restart |
| [C1_C25_DEVELOPMENT_ROUND17.md](C1_C25_DEVELOPMENT_ROUND17.md) | Round seventeen: R1.1 activity counting extracted and unit-tested, candidate re-packaged |
| [C1_C25_DEVELOPMENT_ROUND18.md](C1_C25_DEVELOPMENT_ROUND18.md) | Round eighteen: R2.2 recorded pnpm-store preflight, aggregate rebuild and restaged candidate |
| [C1_C25_DEVELOPMENT_ROUND20.md](C1_C25_DEVELOPMENT_ROUND20.md) | Round twenty: restart closes the page transport before stopping the host, with a re-packaged candidate |
| [C1_C25_DEVELOPMENT_ROUND23.md](C1_C25_DEVELOPMENT_ROUND23.md) | Round twenty-three: R1.3 Host query for saved-versus-running bundle selection, rebuilt candidate |
| [C1_C25_DEVELOPMENT_ROUND24.md](C1_C25_DEVELOPMENT_ROUND24.md) | Round twenty-four: the Plugins page adopts the Host's pending-restart answer after a page rebuild |
| [C1_C25_DEVELOPMENT_ROUND27.md](C1_C25_DEVELOPMENT_ROUND27.md) | Round twenty-seven: R6.5 combo URL package attribution fix, bridge regression and rebuilt candidate |
| [C1_C25_DEVELOPMENT_ROUND29.md](C1_C25_DEVELOPMENT_ROUND29.md) | Round twenty-nine: R2.4 local-import policy with `require-record` in the VS Code profile and a rebuilt candidate |
| [C1_C25_DEVELOPMENT_ROUND34.md](C1_C25_DEVELOPMENT_ROUND34.md) | Round thirty-four: R3 page action offering the local folder reinstall from an unprovable repair, plus a rebuilt candidate |
| [C1_C25_DEVELOPMENT_FINAL.md](C1_C25_DEVELOPMENT_FINAL.md) | Closing report: R1–R10 status, evidence, and the prerequisites the remaining items wait on |
| [C1_C25_REMAINING_DESIGN.md](C1_C25_REMAINING_DESIGN.md) | Design notes for the remaining items: shared-host admission, a real offline fixture, and a client-visible model readiness fact |
| [C1_C25_PRODUCT_ROUND_A2_A3.md](C1_C25_PRODUCT_ROUND_A2_A3.md) | A2 maintenance admission and A3 shared-mode terminal/editor wiring with host-owned launch files |
| [C1_C20_ACCEPTANCE.md](C1_C20_ACCEPTANCE.md) | Independent code acceptance: per-item verdicts, residual defects and locally rerun checks |
| [C21_C25_DEVELOPMENT_HANDOFF.md](C21_C25_DEVELOPMENT_HANDOFF.md) | Developer steps for companion replies, package assets, Node startup, provider ownership and Request transport; not implementation acceptance |
| [C1_C20_IMPLEMENTATION_REPORT.md](C1_C20_IMPLEMENTATION_REPORT.md) | Workstream four delivery: what C1–C20 now do, what remains, why, and the next order |
| [DEPLOY.md](DEPLOY.md) | Operator steps: install, provider, plugins, storage, updates, troubleshooting |
| [PRODUCT.md](PRODUCT.md) | Product boundary and architecture |
| [ROADMAP.md](ROADMAP.md) | Ordered delivery phases and acceptance criteria |
| [BACKLOG.md](BACKLOG.md) | Current prioritized task list |
| [MIGRATION.md](MIGRATION.md) | What was carried from legacy-project, and what was intentionally left behind |

## Authority

- Current code and tests in this repository are authoritative.
- The DSH source tree is the implementation base.
- legacy-project remains a reference for VS Code integration and prior product decisions only. It is not a runtime dependency.

## Editing boundary

The fork ships upstream DSH as its base, so product work stays out of `packages/`:

| Path | Owner | Product changes |
| --- | --- | --- |
| `apps/vscode/**` | this fork | allowed: the carrier, host, webview shell, and its tests |
| `apps/vscode/profile/**`, `apps/vscode/deploy/**` | this fork | allowed: deployment overlays, presets, and packaging inputs |
| `docs/vscode/**` | this fork | allowed |
| `packages/**` | upstream DSH | do not edit for product work; an upstream fix is a backport recorded in [FORK_DIVERGENCE.md](FORK_DIVERGENCE.md) |
| `vendor/**`, `scripts/**` | upstream | do not edit for product work |

Before handing off, run `git status --short packages/` and confirm this change added nothing there; a new path under `packages/` is a divergence that needs its own record, not a drive-by fix. Presentation gaps caused by the VS Code Webview belong to the carrier — the shell's injected stylesheet or the host bridge — not to a DSH component's stylesheet.

## First instruction to an implementer

Do not add a legacy-project `Task`, `AgentLoop`, `ToolRegistry`, `ClineMessage`, `session_events.jsonl`, DSH sidecar, DSH Web server or Simple Browser page. Start by making the DSH fork build, then add `apps/vscode` as an in-process DSH application.
