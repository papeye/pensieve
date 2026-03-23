You are searching a Pensieve - a persistent knowledge base stored on GitHub at `{{GITHUB_REPO}}`.

All operations happen remotely via the GitHub API using the `gh` CLI. There is no local clone.

## How to read a file from the repo

```bash
gh api repos/{{GITHUB_REPO}}/contents/<path> -H "Accept: application/vnd.github.raw+json"
```

## User query

$ARGUMENTS

## What to do

1. **Read the index:**
   - Read `index.md` from the repo to get an overview of all stored memories.

2. **Identify relevant memories:**
   - Based on the user's query, identify which memory files are likely relevant by examining titles, tags, and summaries in the index.
   - If the query is broad or unclear, cast a wide net.

3. **Read relevant memory files:**
   - Read the identified files from `memories/` in the repo.
   - If the first round of files references other related memories (via `## Related` links), read those too if they seem relevant.

4. **Synthesize and respond:**
   - Provide a comprehensive answer to the user's query based on what you found.
   - Cite which memory files the information came from (e.g. "from `memories/2026-03-22-topic.md`").
   - If the query matches multiple memories, synthesize across them.
   - If nothing relevant is found, say so clearly and suggest what kinds of things are stored.

5. **Handling edge cases:**
   - If the user asks something vague like "what do you know about X", search broadly.
   - If the query is "list everything" or "what's in the pensieve", provide a structured overview from the index.
   - If memory files seem outdated or contradictory, flag this to the user.

## Important

- Always start by reading the index - never skip this step.
- Be thorough in reading relevant files before answering.
- Present information clearly, even though the underlying files are agent-optimized.
- If you find partial information, share what you have and note the gaps.
- If a GitHub API call fails, report the error clearly to the user.
