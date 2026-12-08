# Downloadable skill catalog

This folder is the complete set of installable skills for users. It holds every third-party skill the product ships plus every optional one, so an operator can copy any of them into a user or project skill directory.

`apps/vscode/profile/skills` is the built-in set that ships inside the VSIX; the copies here of those skills exist so a user can also install them manually elsewhere. The product's own small skills (`skill-creator`, `markitdown`, `dsh-mcp-setup`) are built in only and are not duplicated here.

## Built-in skills, also downloadable

| Skill | What it does | Source | License |
|---|---|---|---|
| `grill-me` | User entry point for the interview workflow | [mattpocock/skills](https://github.com/mattpocock/skills) | MIT |
| `grilling` | The interview procedure `grill-me` loads | [mattpocock/skills](https://github.com/mattpocock/skills) | MIT |
| `ui-ux-pro-max` | UI/UX design intelligence with local search data | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | MIT |
| `ppt-master` | Editable .pptx decks, templates, beautification | [hugohe3/ppt-master](https://github.com/hugohe3/ppt-master) | MIT |
| `frontend-slides` | HTML presentation decks, pptx conversion | [moon-fork/frontend-slides](https://github.com/moon-fork/frontend-slides) | MIT |

## Optional superpowers skills

| Skill | What it does | License |
|---|---|---|
| `superpowers/brainstorming` | Generate and compare solution options before planning | MIT |
| `superpowers/writing-plans` | Write a multi-step implementation plan with checkpoints | MIT |
| `superpowers/executing-plans` | Execute a written plan task by task | MIT |
| `superpowers/systematic-debugging` | Root-cause tracing instead of guessing | MIT |
| `superpowers/test-driven-development` | Start behavior changes from a failing test | MIT |
| `superpowers/verification-before-completion` | Prove work is done before claiming it | MIT |
| `superpowers/requesting-code-review` | Ask for a structured review | MIT |
| `superpowers/receiving-code-review` | Handle review feedback | MIT |
| `superpowers/subagent-driven-development` | Dispatch each task to a fresh subagent and reviewer | MIT |
| `superpowers/using-git-worktrees` | Isolate work in a git worktree | MIT |
| `superpowers/finishing-a-development-branch` | Close out a branch after the work lands | MIT |
| `superpowers/writing-skills` | Author or revise a skill | MIT |
| `superpowers/using-superpowers` | Entry point that explains the methodology | MIT |
| `superpowers/diagnosing-superpowers` | Debug the framework itself | MIT |
| `superpowers/dispatching-parallel-agents` | Fan work out across parallel subagents | MIT |

## Not included, and why

| Skill | Reason | Where to get it |
|---|---|---|
| `impeccable` | Its launcher downloads a self-contained binary on first run; unusable on an intranet | [tarrragon/claude](https://github.com/tarrragon/claude) |
| `anthropics/skills` | The repository has no standard LICENSE, so redistribution is unclear | [anthropics/skills](https://github.com/anthropics/skills) |
| `guizang-ppt-skill` | AGPL-3.0; removed to avoid distributing copyleft content with the product | [op7418/guizang-ppt-skill](https://github.com/op7418/guizang-ppt-skill) |

## Install a skill

1. Create the target directory: `%USERPROFILE%\.dsh\skills\<name>` for the current user, or `<project>\.dsh\skills\<name>` for one project.
2. Copy the skill directory contents there. The folder must contain `SKILL.md` with `name` and `description` frontmatter.
3. In DSH, ask the agent to list skills, or open Settings → 内置插件 → Skills to confirm the skill appears.
4. Remove the directory to uninstall; no restart is needed because the preset skill provider watches these roots.

## Namespacing

Upstream superpowers skills reference each other as `superpowers:<name>`. DSH resolves bare skill names, so strip the prefix when copying a skill in, or the model's load request will name an unknown skill. The copies here keep the upstream text otherwise unchanged.

## Maintenance

- Update a skill by replacing its directory from the same upstream source, then re-check the license line.
- Record the source URL, commit or release, license, and review date whenever a skill is added or updated.
- Keep AGPL and unclear-license content out of this folder.
