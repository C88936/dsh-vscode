# Built-in skills

These skills ship inside the VSIX. The extension host registers them as the `vscode-bundled-skills` provider, rooted at `<extension>/profile/skills` with `includeDefaultRoots: false` and no watching, so every agent sees them without configuration.

This is the single curated set. Every other skill lives in `apps/vscode/skills-offered/` for users to install themselves, so the shipped catalog stays small and predictable for Qwen4.

Agents also see locally installed skills (project `.dsh/skills`, user `~/.dsh/skills`, and compatible Claude Code / Cursor project roots) through each preset's own skill provider; this directory is only the shipped set.

## What ships

| Skill | Use it when | Source | License | Dependencies |
|---|---|---|---|---|
| `grill-me` | A plan or design needs interrogation; user-invoked alias | [mattpocock/skills](https://github.com/mattpocock/skills) | MIT | `grilling` |
| `grilling` | The interview procedure `grill-me` loads | [mattpocock/skills](https://github.com/mattpocock/skills) | MIT | none |
| `ui-ux-pro-max` | UI/UX decisions: layout, palette, typography, accessibility, responsive behavior | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | MIT | Python (standard library) |
| `ppt-master` | An editable .pptx deck, template filling, or beautification | [hugohe3/ppt-master](https://github.com/hugohe3/ppt-master) | MIT | Python 3.12 + python-pptx 1.0.2, both in the runtime |
| `frontend-slides` | HTML presentation decks, or converting a .pptx to the web | [moon-fork/frontend-slides](https://github.com/moon-fork/frontend-slides) | MIT | Node for PDF export; HTML decks work offline |
| `markitdown` | A PDF/Office/HTML file must become Markdown the agent can read | self-authored wrapper | MIT (this file) | `markitdown` CLI, or DSH document tools |
| `skill-creator` | A user wants a durable new skill or a revision of one | self-authored | MIT (this file) | none |
| `dsh-mcp-setup` | An already downloaded MCP server must be configured | self-authored | MIT (this file) | none |

`apps/vscode/skills-offered/` is the complete downloadable catalog: copies of the third-party skills built in here, plus the 15 superpowers skills for users who want the methodology. It is not shipped in the VSIX.

## Why this set

- **grill-me** is ~160 bytes; it loads `grilling`, which is bundled beside it. The alias only works because its dependency ships too.
- **ui-ux-pro-max** carries its design knowledge as searchable local data, so the model looks up decisions instead of inventing them. It replaces bundling `impeccable`, whose launcher downloads a binary on first run.
- **ppt-master** and **frontend-slides** cover the two deliverable formats users ask for: native .pptx and HTML decks.
- **markitdown** falls back to DSH document tools when its CLI is absent, so it still works offline.
- **skill-creator** and **dsh-mcp-setup** are product plumbing, not methodology.

## Model notes

- Descriptions are the only text the model sees before choosing; keep them short and trigger-focused when editing.
- Eight descriptions keep the catalog cheap for Qwen4-35B-A3B; adding the full superpowers family would add fifteen more choices the model must filter.
- Prefer script-backed steps over free-form prose.

## Install and update

- Add a skill by creating `<name>/SKILL.md` here with `name` and `description` frontmatter, then rebuild the extension. The directory is copied into the VSIX under `profile/skills`.
- To update an upstream skill, re-download the same source, replace the directory, and re-check the license line in this table.
- Third-party skills keep their upstream content; record any local edit next to the entry.

## Verification

`apps/vscode/tests/bundled-skills.spec.ts` reads every `SKILL.md` here, checks the frontmatter, and fails when a directory lacks a description or a listed skill disappears.
