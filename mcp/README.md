# Pensieve MCP server

Use your Pensieve from **Claude Desktop, Claude web, Claude mobile, or any other
MCP client** — not just Claude Code slash commands.

This is a small [Model Context Protocol](https://modelcontextprotocol.io) server
that exposes your pensieve over two equivalent surfaces:

- **Tools** — `read_index`, `list_memories`, `read_memory`, `write_memory`,
  `write_index` (a thin layer over the GitHub Contents API; SHA handling is
  automatic).
- **Prompts** — `pensieve-add` and `pensieve-search`, the same instructions as
  the Claude Code slash commands. In Claude Desktop they appear in the `+` menu.

The model does all the thinking (what to save, how to structure it, how to
synthesize a search) — the server just provides repo access. It has **no runtime
dependencies** and runs unchanged on Node and Cloudflare Workers.

You self-host your own instance. One deployment = one pensieve, configured with
your repo and your token. Pick the path that fits you:

| Path | Where it runs | Works in | Hosting |
|------|---------------|----------|---------|
| **Local (stdio)** | your machine | Claude Desktop | none |
| **Remote (Cloudflare Worker)** | the cloud | Desktop, web, mobile | free Cloudflare account |

---

## 1. Create a GitHub token

Both paths need a [fine-grained personal access token](https://github.com/settings/tokens?type=beta)
scoped to **only your pensieve repo**:

1. **Generate new token (fine-grained)**.
2. **Repository access → Only select repositories →** your pensieve repo.
3. **Permissions → Repository permissions → Contents → Read and write**.
4. Generate and copy the token (`github_pat_…`).

---

## 2a. Local install (stdio)

No hosting; the token stays on your machine. Claude Desktop only.

```bash
cd mcp
npm install
npm run build
```

Add this to your Claude Desktop config
(`~/Library/Application Support/Claude/claude_desktop_config.json` on macOS,
`%APPDATA%\Claude\claude_desktop_config.json` on Windows):

```json
{
  "mcpServers": {
    "pensieve": {
      "command": "node",
      "args": ["/absolute/path/to/pensieve/mcp/dist/stdio.js"],
      "env": {
        "GITHUB_REPO": "YOUR_USERNAME/YOUR_PENSIEVE_REPO",
        "GITHUB_TOKEN": "github_pat_xxx"
      }
    }
  }
}
```

Restart Claude Desktop. You'll see the `pensieve` tools, and `pensieve-add` /
`pensieve-search` in the `+` (attach) menu.

---

## 2b. Remote install (Cloudflare Worker)

Works everywhere Claude has connectors (Desktop, web, mobile). Free tier is
plenty. Requires a [Cloudflare account](https://dash.cloudflare.com/sign-up).

1. Edit `wrangler.toml` and set `GITHUB_REPO` to your repo.
2. Deploy and set secrets:

   ```bash
   cd mcp
   npm install
   npx wrangler login
   npx wrangler deploy

   # A random string you'll give to Claude — protects the endpoint:
   npx wrangler secret put MCP_AUTH_TOKEN
   # Your fine-grained PAT from step 1:
   npx wrangler secret put GITHUB_TOKEN
   ```

   Deploy prints a URL like `https://pensieve-mcp.<you>.workers.dev`.

3. In Claude, go to **Settings → Connectors → Add custom connector**, paste the
   Worker URL, and supply the `MCP_AUTH_TOKEN` as the bearer token when prompted.

> **Security:** the endpoint can read and write your repo, so always set
> `MCP_AUTH_TOKEN`. Without it the Worker serves anyone who finds the URL.

---

## How it maps to the slash commands

The prompt text in `src/pensieve.ts` is ported directly from
`commands/pensieve-add.md` and `commands/pensieve-search.md` in the template
root, with `gh` CLI calls replaced by tool calls. If you change command
behavior, change it in both places. See the root `CLAUDE.md`.

## Development

```bash
npm run typecheck   # tsc --noEmit
npm run build       # emit dist/ for the stdio entry
npm run dev         # wrangler dev — local Worker at http://localhost:8787
```

Smoke-test the protocol without a real token:

```bash
echo '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' \
  | GITHUB_REPO=o/r GITHUB_TOKEN=x node dist/stdio.js
```
