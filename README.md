<p>
  <img src="pensieve.png" alt="Pensieve logo" width="120" align="left" style="margin-right: 16px;" />
</p>

# Pensieve

A persistent, AI-agent-powered knowledge base for storing discoveries, insights, and anything you don't want to forget across sessions. Named after [Dumbledore's memory basin](https://harrypotter.fandom.com/wiki/Pensieve) — you pour thoughts in, pull them out later.

## How it works

You interact with your Pensieve exclusively through [Claude Code](https://docs.anthropic.com/en/docs/claude-code) slash commands. You never need to read or edit the memory files directly — the agent handles all reading, writing, indexing, and retrieval.

Everything is stored on GitHub. There is no local clone — the agent reads and writes directly to your repo via the GitHub API.

**Two commands, available from any project:**

- **`/pensieve-add [instruction]`** — Store a new memory. Without arguments, it summarizes your current session. With arguments, it follows your instructions on what to save. It automatically checks for existing memories on the same topic and updates them instead of creating duplicates. Every change is committed directly to your GitHub repo.

- **`/pensieve-search [query]`** — Retrieve information. The agent reads the index, identifies relevant memories, reads the full files, and synthesizes a response. Ask it anything — broad or specific.

**Examples:**

```
/pensieve-add The key insight from this debugging session: React's useEffect cleanup runs before every re-run, not just on unmount

/pensieve-add Summarize what we learned about Kubernetes pod scheduling

/pensieve-add                          (no args — summarizes the whole session)

/pensieve-search What do I know about React hooks?

/pensieve-search list everything
```

## Setup

Requires [Claude Code](https://docs.anthropic.com/en/docs/claude-code) and [GitHub CLI](https://cli.github.com) (`gh`), authenticated.

1. **Create your repo from this template** — click [**Use this template**](https://github.com/papeye/pensieve/generate) above, name it whatever you like (e.g. `pensieve`), and set it to **Private**.

2. **Clone your new repo, run setup, delete the clone:**

   ```bash
   git clone https://github.com/YOUR_USERNAME/YOUR_REPO.git
   cd YOUR_REPO
   ./setup.sh
   cd ..
   rm -rf YOUR_REPO
   ```

That's it. The setup script cleans up template files from your repo (examples, logo, this README), resets the index, installs two global Claude Code commands, and you're done. The local clone is only needed for this one-time setup.

## Use it beyond Claude Code (Desktop / web / mobile)

The slash commands above are Claude Code only. To reach the same pensieve from the **Claude Desktop app, Claude web, or mobile**, deploy the bundled [MCP server](mcp/) — a small, dependency-free Model Context Protocol server that exposes your pensieve as tools (and the same add/search prompts) to any MCP client.

You self-host your own instance (one deployment = your repo + your token). Two paths:

- **Local (stdio)** — runs on your machine, zero hosting, Claude Desktop only.
- **Remote (Cloudflare Worker)** — free tier, works in Desktop, web, and mobile as a custom connector.

See [`mcp/README.md`](mcp/) for step-by-step setup. (`setup.sh` removes the `mcp/` folder from your data repo, so deploy it from this template repo or your local clone before cleanup.)

## How it works under the hood

```
Your GitHub repo after setup:
├── CLAUDE.md           # Agent instructions
├── index.md            # Central index — table of all memories with titles, tags, and summaries
├── memories/           # Individual memory files
│   └── *.md
└── .gitignore
```

**Memory files** are markdown with YAML frontmatter (title, date, tags, source). They're structured for agent consumption — information-dense, tagged for discoverability, with cross-references to related memories. The agent presents this information to you in a human-friendly way when you search.

**The index** (`index.md`) is a markdown table that the agent reads first on every search to orient itself before diving into specific files. It's kept in sync automatically by the add command.

**All reads and writes** go through the GitHub API via `gh`. No local files are touched — your pensieve lives entirely on GitHub.

## Design decisions

**Why fully remote?** No local state to manage, no sync issues, works from any machine with `gh` authenticated. Your knowledge base is always one place: your GitHub repo.

**Why markdown files?** Simple, diffable, version-controllable, and readable by any agent without special tooling. Git gives you full history of your knowledge base for free.

**Why agent-to-agent format?** Memory files are optimized for information density rather than human readability. You always interact through the agent, which presents information clearly. This lets memories be more thorough and structured without worrying about prose quality.

**Why a flat index?** A single markdown table is fast for an agent to scan and simple to maintain. It works well up to ~200 memories. Beyond that, you'd want to introduce category subdirectories or a tags-based secondary index.

## Scaling

| Memories | Experience | Notes |
|----------|-----------|-------|
| 1-200 | Smooth | Index is a quick scan, search is fast |
| 200-500 | Manageable | Consider adding category subdirectories and splitting the index |
| 500+ | Needs evolution | Switch to structured metadata (JSON/YAML) for programmatic filtering, or add embedding-based search |

You'll know it's time to evolve when `/pensieve-search` starts needing to read 10+ files to answer a query.

## License

MIT
