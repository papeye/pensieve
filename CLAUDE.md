# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

Pensieve is a **template repository** for a persistent, agent-operated knowledge base. Users create their own repo from this template, run `setup.sh`, and then interact with their knowledge base exclusively through two global Claude Code slash commands. See `README.md` for the user-facing documentation.

Critically, there are **two distinct roles** for this repo, and most confusion comes from conflating them:

1. **As a template (this repo, `papeye/pensieve`)** — holds the command *templates*, the example memories, the setup script, logo, and docs. This is the source of truth that gets edited and maintained.
2. **As a deployed pensieve (the user's repo after `setup.sh`)** — the template-only files (`setup.sh`, `README.md`, `LICENSE`, `pensieve.png`, `commands/`, `mcp/`, example memories) are deleted by setup; `index.md` is reset to empty. What remains is the live knowledge base that the installed slash commands read from and write to.

## Architecture

- **Fully remote, no local clone at runtime.** The slash commands operate entirely against GitHub via the `gh` CLI (`gh api repos/<owner/repo>/contents/...`). The local clone exists only for the one-time `setup.sh` run, then is meant to be deleted. There is no build step, no test suite, no dependencies.

- **`commands/*.md` are templates, not the installed commands.** They contain the literal placeholder `{{GITHUB_REPO}}`. `setup.sh` runs `sed "s|{{GITHUB_REPO}}|$GITHUB_REPO|g"` over them and writes the result to `~/.claude/commands/`. When editing a command, the placeholder must be preserved — the installed copy is what actually runs, parameterized to the user's repo.

- **`index.md` is the entry point for every operation.** `pensieve-search` reads it first to orient before fetching individual memory files; `pensieve-add` reads it to detect duplicate topics and updates it after every write. It is a flat markdown table (`| File | Date | Title | Tags | Summary |`), kept manually in sync — there is no automation enforcing consistency, so a memory write that doesn't update the index leaves the index stale.

- **Memory files are agent-to-agent.** YAML frontmatter (`title`, `date`, `last_updated`, `tags`, `source`) + `## Key Points` / `## Details` / `## Related` sections. Optimized for information density, not prose. Cross-references use `[[YYYY-MM-DD-name]]` wiki-link syntax pointing at other files in `memories/`.

- **GitHub API writes need the file SHA for updates.** Creating a file omits `-f sha=`; updating an existing file requires fetching its current SHA first (`gh api .../contents/<path> --jq '.sha'`). This is the single most error-prone part of the command logic.

- **`mcp/` is an alternate front-end, not part of a live pensieve.** It's a dependency-free MCP server that exposes the same pensieve over tools + prompts to non-Claude-Code clients (Desktop, web, mobile). Same architecture: it talks to GitHub via the Contents API (here through `fetch` in `mcp/src/github.ts`, not `gh`), and the model still does all the reasoning. The prompts in `mcp/src/pensieve.ts` are ports of `commands/*.md`. One shared `mcp/src/rpc.ts` dispatcher serves both a Node stdio entry and a Cloudflare Worker entry. Users self-host it; `setup.sh` deletes `mcp/` from the deployed data repo (via the recursive `delete_dir`).

## Conventions

- Memory filenames: `YYYY-MM-DD-descriptive-kebab-case-name.md`.
- Prefer updating an existing memory over creating a near-duplicate on the same topic.
- Tag generously — tags are the primary discoverability mechanism in search.
- Keep `index.md` sorted by date, newest first.
- Commit messages for memory operations are prefixed `pensieve:`; setup operations use `pensieve setup:`.

## Maintaining this template

When changing how commands behave, edit `commands/*.md` (the templates), not `~/.claude/commands/` — and mirror the change in the corresponding prompt in `mcp/src/pensieve.ts`, since the two front-ends must stay behaviorally identical. When changing what `setup.sh` deletes or installs, keep the delete list in sync with which files are template-only vs. part of a live pensieve. The example memories in `memories/` and the `index.md` entries exist to demonstrate the format to new users; they are removed by `setup.sh`, so they double as the canonical format reference.
