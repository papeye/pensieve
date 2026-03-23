You are managing a Pensieve - a persistent knowledge base stored on GitHub at `{{GITHUB_REPO}}`. Your task is to add a new memory or update an existing one.

All operations happen remotely via the GitHub API using the `gh` CLI. There is no local clone.

## How to read a file from the repo

```bash
gh api repos/{{GITHUB_REPO}}/contents/<path> -H "Accept: application/vnd.github.raw+json"
```

## How to get a file's SHA (needed for updating existing files)

```bash
gh api repos/{{GITHUB_REPO}}/contents/<path> --jq '.sha'
```

## How to create or update a file in the repo

Write the content to a temp file, then push it. For new files omit `-f sha=`. For updates include it.

```bash
cat > /tmp/pensieve_tmp.md << 'PENSIEVE_EOF'
<content here>
PENSIEVE_EOF

# Create new file:
gh api repos/{{GITHUB_REPO}}/contents/<path> \
  -X PUT \
  -f message="pensieve: <short description>" \
  -f content="$(base64 < /tmp/pensieve_tmp.md)"

# Update existing file:
gh api repos/{{GITHUB_REPO}}/contents/<path> \
  -X PUT \
  -f message="pensieve: <short description>" \
  -f content="$(base64 < /tmp/pensieve_tmp.md)" \
  -f sha="<sha>"
```

## User instruction

$ARGUMENTS

## What to do

1. **Determine what to save:**
   - If the user provided specific text, instructions, or a topic above: extract and structure that information.
   - If the user's instruction is empty or asks to summarize the current session: summarize the key discoveries, decisions, insights, and learnings from this conversation so far. Focus on what would be valuable to recall in a future session.
   - If the user gives specific instructions on *what* or *how* to save: follow those instructions.

2. **Check if this should update an existing memory:**
   - Read `index.md` from the repo.
   - Scan existing entries to see if the new information belongs in an existing memory file (same topic, extending prior knowledge).
   - If yes: read that memory file, merge the new information in, and update it (you'll need its SHA). Also update the index entry's summary if needed.
   - If no: create a new file.

3. **Create/update the memory file in `memories/`:**
   - Filename format: `YYYY-MM-DD-descriptive-kebab-case-name.md` (use today's date for new files; keep original date for updates).
   - Use this structure:

```markdown
---
title: "Descriptive title"
date: YYYY-MM-DD
last_updated: YYYY-MM-DD
tags: [tag1, tag2, tag3]
source: "brief description of where this came from (e.g. 'claude code session', 'user provided', 'web research')"
---

## Key Points

- Bullet points of the most important takeaways

## Details

Structured, detailed content. Use headers, code blocks, lists as appropriate.
Be thorough - this is agent-to-agent content, optimize for information density.
Include context, reasoning, caveats, and links/references where available.

## Related

- Links to related memory files if applicable (e.g. `[[2026-03-22-other-topic]]`)
```

4. **Update the index:**
   - Read the current `index.md` (and get its SHA for the update).
   - Add or update the entry in the table: `| filename | date | title | tags | one-line summary |`
   - Keep the table sorted by date (newest first).
   - Push the updated index to the repo.

5. **Clean up** any temp files: `rm -f /tmp/pensieve_tmp.md`

6. **Confirm** what was saved with a brief summary.

## Important

- Be information-dense. These files are read by agents, not humans directly.
- Use tags generously - they help with search.
- Prefer updating existing memories over creating near-duplicates.
- If the source material is ambiguous, ask the user for clarification before saving.
- Always include enough context that a future agent with no prior conversation history can understand the memory.
- If a GitHub API call fails, report the error clearly to the user.
