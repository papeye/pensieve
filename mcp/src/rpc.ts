// Minimal Model Context Protocol (MCP) JSON-RPC dispatcher.
//
// Implements just the methods a tool/prompt server needs: initialize,
// tools/list, tools/call, prompts/list, prompts/get, ping. Shared by both the
// stdio entry point and the Cloudflare Worker so the protocol logic lives in
// exactly one place. No external dependencies.

import { GitHubClient } from "./github.js";
import { tools, prompts } from "./pensieve.js";

const SERVER_INFO = { name: "pensieve", version: "0.1.0" };
const DEFAULT_PROTOCOL = "2025-06-18";

export interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string };
}

function ok(id: JsonRpcRequest["id"], result: unknown): JsonRpcResponse {
  return { jsonrpc: "2.0", id: id ?? null, result };
}

function err(id: JsonRpcRequest["id"], code: number, message: string): JsonRpcResponse {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

/**
 * Handle a single JSON-RPC message. Returns the response, or null for
 * notifications (messages without an `id`), which must not be answered.
 */
export async function handleMessage(
  msg: JsonRpcRequest,
  gh: GitHubClient,
): Promise<JsonRpcResponse | null> {
  const isNotification = msg.id === undefined || msg.id === null;

  switch (msg.method) {
    case "initialize": {
      const requested = (msg.params?.protocolVersion as string) || DEFAULT_PROTOCOL;
      return ok(msg.id, {
        protocolVersion: requested,
        capabilities: { tools: { listChanged: false }, prompts: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions:
          "This is the user's personal Pensieve knowledge base. " +
          "READING is always fine: use read_index, list_memories, and read_memory freely to answer questions (or the pensieve-search prompt). " +
          "WRITING is ALWAYS a deliberate, explicit user action: only call write_memory / write_index when the user has invoked the pensieve-add prompt or has explicitly told you to save something. " +
          "Never save proactively, never infer that something should be remembered, and never write during ordinary conversation.",
      });
    }

    case "notifications/initialized":
    case "notifications/cancelled":
      return null; // notifications: no response

    case "ping":
      return ok(msg.id, {});

    case "tools/list":
      return ok(msg.id, {
        tools: tools.map((t) => ({
          name: t.name,
          description: t.description,
          inputSchema: t.inputSchema,
        })),
      });

    case "tools/call": {
      const name = msg.params?.name as string;
      const args = (msg.params?.arguments as Record<string, unknown>) ?? {};
      const tool = tools.find((t) => t.name === name);
      if (!tool) return err(msg.id, -32602, `Unknown tool: ${name}`);
      try {
        const text = await tool.handler(args, gh);
        return ok(msg.id, { content: [{ type: "text", text }], isError: false });
      } catch (e) {
        const text = e instanceof Error ? e.message : String(e);
        return ok(msg.id, { content: [{ type: "text", text }], isError: true });
      }
    }

    case "prompts/list":
      return ok(msg.id, {
        prompts: prompts.map((p) => ({
          name: p.name,
          description: p.description,
          arguments: p.arguments,
        })),
      });

    case "prompts/get": {
      const name = msg.params?.name as string;
      const args = (msg.params?.arguments as Record<string, string>) ?? {};
      const prompt = prompts.find((p) => p.name === name);
      if (!prompt) return err(msg.id, -32602, `Unknown prompt: ${name}`);
      return ok(msg.id, {
        description: prompt.description,
        messages: [
          { role: "user", content: { type: "text", text: prompt.build(args) } },
        ],
      });
    }

    default:
      if (isNotification) return null;
      return err(msg.id, -32601, `Method not found: ${msg.method}`);
  }
}
