// Cloudflare Worker (remote) transport for the Pensieve MCP server.
//
// Exposes a stateless Streamable-HTTP MCP endpoint: clients POST JSON-RPC and
// get a JSON-RPC response back. This is the "custom connector" path — add the
// deployed URL in Claude under Settings → Connectors.
//
// Configure with `wrangler secret put` / vars (see wrangler.toml):
//   GITHUB_REPO    owner/repo of your pensieve     (required)
//   GITHUB_TOKEN   fine-grained PAT, contents r/w  (required, secret)
//   GITHUB_BRANCH  branch to use                   (optional)
//   MCP_AUTH_TOKEN shared secret; if set, requests must send
//                  `Authorization: Bearer <token>`. STRONGLY recommended —
//                  the endpoint can read and write your repo.

import { GitHubClient } from "./github.js";
import { handleMessage, JsonRpcRequest, JsonRpcResponse } from "./rpc.js";

interface Env {
  GITHUB_REPO: string;
  GITHUB_TOKEN: string;
  GITHUB_BRANCH?: string;
  MCP_AUTH_TOKEN?: string;
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Mcp-Session-Id",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });
}

function authorized(req: Request, env: Env): boolean {
  if (!env.MCP_AUTH_TOKEN) return true; // unprotected (warned against in README)
  const header = req.headers.get("Authorization") ?? "";
  const token = header.replace(/^Bearer\s+/i, "");
  return token === env.MCP_AUTH_TOKEN;
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

    // GET is used by some clients to open an SSE stream; this stateless server
    // has no server-initiated messages, so we decline it cleanly.
    if (req.method === "GET") {
      return new Response("Pensieve MCP server. POST JSON-RPC to this endpoint.", {
        status: 405,
        headers: CORS,
      });
    }

    if (req.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405, headers: CORS });
    }

    if (!authorized(req, env)) {
      return json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Unauthorized" } }, 401);
    }

    let payload: unknown;
    try {
      payload = await req.json();
    } catch {
      return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400);
    }

    let gh: GitHubClient;
    try {
      gh = new GitHubClient({
        repo: env.GITHUB_REPO,
        token: env.GITHUB_TOKEN,
        branch: env.GITHUB_BRANCH || undefined,
      });
    } catch (e) {
      return json(
        { jsonrpc: "2.0", id: null, error: { code: -32603, message: e instanceof Error ? e.message : String(e) } },
        500,
      );
    }

    // Support both a single message and a JSON-RPC batch.
    if (Array.isArray(payload)) {
      const responses: JsonRpcResponse[] = [];
      for (const msg of payload as JsonRpcRequest[]) {
        const res = await handleMessage(msg, gh);
        if (res) responses.push(res);
      }
      return responses.length ? json(responses) : new Response(null, { status: 202, headers: CORS });
    }

    const res = await handleMessage(payload as JsonRpcRequest, gh);
    return res ? json(res) : new Response(null, { status: 202, headers: CORS });
  },
};
