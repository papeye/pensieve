// Local stdio transport for the Pensieve MCP server.
//
// MCP stdio framing is newline-delimited JSON: one JSON-RPC message per line,
// responses written the same way. Configured via environment variables, so it
// drops straight into a Claude Desktop config or any stdio MCP client.
//
//   GITHUB_REPO   owner/repo of your pensieve     (required)
//   GITHUB_TOKEN  fine-grained PAT, contents r/w  (required)
//   GITHUB_BRANCH branch to use                   (optional)

import { createInterface } from "node:readline";
import { GitHubClient } from "./github.js";
import { handleMessage } from "./rpc.js";

function buildClient(): GitHubClient {
  return new GitHubClient({
    repo: process.env.GITHUB_REPO ?? "",
    token: process.env.GITHUB_TOKEN ?? "",
    branch: process.env.GITHUB_BRANCH || undefined,
  });
}

function main() {
  let gh: GitHubClient;
  try {
    gh = buildClient();
  } catch (e) {
    process.stderr.write(`pensieve-mcp: ${e instanceof Error ? e.message : e}\n`);
    process.exit(1);
  }

  const rl = createInterface({ input: process.stdin });

  // Process messages strictly in order: each message is fully handled (and its
  // response written) before the next begins. This keeps dependent calls
  // (write_memory then read_memory) from racing if a client pipelines them.
  let queue = Promise.resolve();
  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let msg;
    try {
      msg = JSON.parse(trimmed);
    } catch {
      process.stderr.write(`pensieve-mcp: skipping unparseable line\n`);
      return;
    }
    queue = queue.then(async () => {
      try {
        const res = await handleMessage(msg, gh);
        if (res) process.stdout.write(JSON.stringify(res) + "\n");
      } catch (e) {
        process.stderr.write(`pensieve-mcp: ${e instanceof Error ? e.message : e}\n`);
      }
    });
  });

  process.stderr.write(`pensieve-mcp: stdio server ready (repo ${process.env.GITHUB_REPO})\n`);
}

main();
