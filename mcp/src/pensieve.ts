// Pensieve tool and prompt definitions, transport-agnostic.
//
// Tools are a thin layer over the GitHub Contents API. Prompts are ported from
// the Claude Code slash-command templates (`commands/*.md` in this repo) but
// reference these tools instead of the `gh` CLI. All the "intelligence"
// (deciding what to save, structuring memories, synthesizing search results)
// stays in the model, exactly as it does with the slash commands.

import { GitHubClient } from "./github.js";

export interface ToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  handler: (args: Record<string, unknown>, gh: GitHubClient) => Promise<string>;
}

export interface PromptDef {
  name: string;
  description: string;
  arguments: Array<{ name: string; description: string; required: boolean }>;
  build: (args: Record<string, string>) => string;
}

const MEMORIES_DIR = "memories";

/** Normalize a memory filename to a `memories/<name>.md` repo path. */
function memoryPath(filename: string): string {
  let name = filename.trim().replace(/^\/+/, "");
  if (name.startsWith(`${MEMORIES_DIR}/`)) name = name.slice(MEMORIES_DIR.length + 1);
  if (!name.endsWith(".md")) name += ".md";
  return `${MEMORIES_DIR}/${name}`;
}

export const tools: ToolDef[] = [
  {
    name: "read_index",
    description:
      "Read index.md, the central table of all stored memories (file, date, title, tags, summary). Always read this first to orient before reading individual memories.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    async handler(_args, gh) {
      const content = await gh.readFile("index.md");
      return content ?? "(index.md does not exist yet — the pensieve is empty)";
    },
  },
  {
    name: "list_memories",
    description: "List the filenames of all memory files under memories/.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    async handler(_args, gh) {
      const names = (await gh.listDir(MEMORIES_DIR)).filter((n) => n !== ".gitkeep");
      return names.length ? names.join("\n") : "(no memories stored yet)";
    },
  },
  {
    name: "read_memory",
    description: "Read the raw content of a single memory file from memories/.",
    inputSchema: {
      type: "object",
      properties: {
        filename: {
          type: "string",
          description:
            "Memory filename, e.g. '2026-03-23-topic.md'. The 'memories/' prefix and '.md' suffix are optional.",
        },
      },
      required: ["filename"],
      additionalProperties: false,
    },
    async handler(args, gh) {
      const path = memoryPath(String(args.filename));
      const content = await gh.readFile(path);
      if (content === null) throw new Error(`Memory not found: ${path}`);
      return content;
    },
  },
  {
    name: "write_memory",
    description:
      "Create or update a memory file in memories/. Automatically handles the GitHub SHA, so the same call works for new and existing files. " +
      "IMPORTANT: adding a memory is ALWAYS an explicit, user-initiated action. Only call this after the user has invoked the pensieve-add prompt or has clearly and explicitly asked you to save something. " +
      "Never save proactively, never infer on your own that something is worth remembering, and never call this during ordinary conversation. " +
      "Before creating a new memory, call read_index and prefer updating an existing memory on the same topic over creating a near-duplicate. After writing, keep the index in sync with write_index.",
    inputSchema: {
      type: "object",
      properties: {
        filename: {
          type: "string",
          description:
            "Filename in the form 'YYYY-MM-DD-descriptive-kebab-case-name.md'. The 'memories/' prefix is optional.",
        },
        content: { type: "string", description: "Full markdown content of the memory file." },
        message: {
          type: "string",
          description: "Commit message. Conventionally prefixed 'pensieve:'.",
        },
      },
      required: ["filename", "content"],
      additionalProperties: false,
    },
    async handler(args, gh) {
      const path = memoryPath(String(args.filename));
      const message = String(args.message || `pensieve: update ${path}`);
      await gh.writeFile(path, String(args.content), message);
      return `Saved ${path}`;
    },
  },
  {
    name: "write_index",
    description:
      "Overwrite index.md with new content. Only used as the follow-up to a user-initiated write_memory (see its constraints) to keep the index in sync — never write the index during ordinary conversation. Read the current index first, then write back the full updated table (newest first).",
    inputSchema: {
      type: "object",
      properties: {
        content: { type: "string", description: "Full markdown content of index.md." },
        message: {
          type: "string",
          description: "Commit message. Conventionally prefixed 'pensieve:'.",
        },
      },
      required: ["content"],
      additionalProperties: false,
    },
    async handler(args, gh) {
      const message = String(args.message || "pensieve: update index");
      await gh.writeFile("index.md", String(args.content), message);
      return "Updated index.md";
    },
  },
];

const ADD_PROMPT = (instruction: string) => `You are managing a Pensieve — a persistent knowledge base stored on GitHub. Your task is to add a new memory or update an existing one.

Use the pensieve tools for all repository access:
- \`read_index\` — read the central index table
- \`list_memories\` / \`read_memory\` — inspect existing memories
- \`write_memory\` — create or update a memory file (SHA handled automatically)
- \`write_index\` — write the updated index back

## User instruction

${instruction.trim() || "(none provided — summarize the current session, see below)"}

## What to do

1. **Determine what to save:**
   - If the user provided specific text, instructions, or a topic above: extract and structure that information.
   - If the instruction is empty or asks to summarize the current session: summarize the key discoveries, decisions, insights, and learnings from this conversation so far. Focus on what would be valuable to recall in a future session.
   - If the user gives specific instructions on *what* or *how* to save: follow those instructions.

2. **Check if this should update an existing memory:**
   - Call \`read_index\` and scan existing entries for the same topic.
   - If it belongs in an existing memory: \`read_memory\` it, merge the new information in, and \`write_memory\` the merged result. Update the index entry's summary if needed.
   - If not: create a new file.

3. **Create/update the memory file** with \`write_memory\`:
   - Filename: \`YYYY-MM-DD-descriptive-kebab-case-name.md\` (today's date for new files; keep the original date for updates).
   - Structure:

\`\`\`markdown
---
title: "Descriptive title"
date: YYYY-MM-DD
last_updated: YYYY-MM-DD
tags: [tag1, tag2, tag3]
source: "where this came from (e.g. 'claude session', 'user provided', 'web research')"
---

## Key Points

- Bullet points of the most important takeaways

## Details

Structured, detailed content. Optimize for information density — this is agent-to-agent content.
Include context, reasoning, caveats, and references where available.

## Related

- Links to related memory files if applicable (e.g. \`[[2026-03-22-other-topic]]\`)
\`\`\`

4. **Update the index** with \`write_index\`:
   - Read the current index, add or update the row \`| filename | date | title | tags | one-line summary |\`, keep it sorted by date (newest first), and write it back.

5. **Confirm** what was saved with a brief summary.

## Important
- Be information-dense; tag generously.
- Prefer updating existing memories over creating near-duplicates.
- Include enough context that a future agent with no prior history can understand the memory.
- If the source material is ambiguous, ask for clarification before saving.`;

const SEARCH_PROMPT = (query: string) => `You are searching a Pensieve — a persistent knowledge base stored on GitHub.

Use the pensieve tools for all repository access:
- \`read_index\` — read the central index table (always start here)
- \`list_memories\` — list all memory filenames
- \`read_memory\` — read a specific memory file

## User query

${query.trim() || "(none provided — give a structured overview of everything in the pensieve)"}

## What to do

1. **Read the index** with \`read_index\` to get an overview of all stored memories. Never skip this.
2. **Identify relevant memories** by examining titles, tags, and summaries. If the query is broad or unclear, cast a wide net.
3. **Read the relevant files** with \`read_memory\`. If they reference related memories (via \`## Related\` links), read those too if they seem relevant.
4. **Synthesize and respond:**
   - Give a comprehensive answer grounded in what you found.
   - Cite which memory files the information came from.
   - Synthesize across multiple memories when the query spans them.
   - If nothing relevant is found, say so clearly and suggest what kinds of things are stored.
5. **Edge cases:** for "list everything" / "what's in the pensieve", give a structured overview from the index. Flag outdated or contradictory memories.

## Important
- Present information clearly even though the files are agent-optimized.
- If you find only partial information, share what you have and note the gaps.`;

export const prompts: PromptDef[] = [
  {
    name: "pensieve-add",
    description:
      "Save a memory to your pensieve (or update an existing one). With no instruction, summarizes the current conversation.",
    arguments: [
      {
        name: "instruction",
        description: "What to save, or how to save it. Leave empty to summarize the session.",
        required: false,
      },
    ],
    build: (args) => ADD_PROMPT(args.instruction ?? ""),
  },
  {
    name: "pensieve-search",
    description: "Search your pensieve and synthesize an answer from the relevant memories.",
    arguments: [
      { name: "query", description: "What you want to know.", required: false },
    ],
    build: (args) => SEARCH_PROMPT(args.query ?? ""),
  },
];
