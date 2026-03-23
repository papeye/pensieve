# Pensieve

A persistent knowledge base for storing discoveries, insights, and information across AI sessions. See `README.md` for full documentation.

## Structure

- `memories/` - Individual memory files (`.md`), each covering a specific topic or discovery
- `index.md` - Central index listing all memories with titles, tags, dates, and one-line summaries
- `commands/` - Template command files (source of truth, users copy these to `~/.claude/commands/`)

## Commands

- `/pensieve-add [instruction]` - Add a new memory or update an existing one
- `/pensieve-search [query]` - Search and retrieve information from stored memories

## Conventions

- Memory filenames: `YYYY-MM-DD-descriptive-kebab-case-name.md`
- Memory files use YAML frontmatter (title, date, last_updated, tags, source)
- Files are agent-to-agent: optimized for information density, not human readability
- Index must always be kept in sync with memory files
- Prefer updating existing memories over creating duplicates on the same topic
- Tags should be used generously for discoverability
