// Minimal GitHub Contents API client used by the Pensieve MCP server.
//
// Runs unchanged on Node 18+ and Cloudflare Workers: it relies only on the
// global `fetch`, `TextEncoder`, and `btoa`, so there are no runtime
// dependencies and nothing to keep in sync with an SDK.

export interface GitHubConfig {
  /** "owner/repo" of the pensieve data repository. */
  repo: string;
  /** Fine-grained PAT scoped to that one repo (contents: read & write). */
  token: string;
  /** Branch to read/write. Defaults to the repo's default branch. */
  branch?: string;
}

const API = "https://api.github.com";

/** UTF-8 safe base64 encode that works in both Node and Workers. */
function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  // `btoa` exists in Workers and in modern Node; Buffer is the Node fallback.
  if (typeof btoa === "function") return btoa(binary);
  return Buffer.from(bytes).toString("base64");
}

export class GitHubClient {
  constructor(private cfg: GitHubConfig) {
    if (!cfg.repo) throw new Error("GITHUB_REPO is not configured");
    if (!cfg.token) throw new Error("GITHUB_TOKEN is not configured");
  }

  private headers(accept = "application/vnd.github+json"): HeadersInit {
    return {
      Authorization: `Bearer ${this.cfg.token}`,
      Accept: accept,
      "User-Agent": "pensieve-mcp",
      "X-GitHub-Api-Version": "2022-11-28",
    };
  }

  private contentsUrl(path: string): string {
    const clean = path.replace(/^\/+/, "");
    const url = `${API}/repos/${this.cfg.repo}/contents/${clean}`;
    return this.cfg.branch ? `${url}?ref=${encodeURIComponent(this.cfg.branch)}` : url;
  }

  /** Read a file's raw text content. Returns null if it does not exist. */
  async readFile(path: string): Promise<string | null> {
    const res = await fetch(this.contentsUrl(path), {
      headers: this.headers("application/vnd.github.raw+json"),
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(await this.errorText(res, `read ${path}`));
    return res.text();
  }

  /** Get a file's blob SHA (needed to update it). Returns null if absent. */
  async getSha(path: string): Promise<string | null> {
    const res = await fetch(this.contentsUrl(path), { headers: this.headers() });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(await this.errorText(res, `stat ${path}`));
    const json = (await res.json()) as { sha?: string };
    return json.sha ?? null;
  }

  /** List the file/dir names directly under a directory. Empty if absent. */
  async listDir(path: string): Promise<string[]> {
    const res = await fetch(this.contentsUrl(path), { headers: this.headers() });
    if (res.status === 404) return [];
    if (!res.ok) throw new Error(await this.errorText(res, `list ${path}`));
    const json = (await res.json()) as Array<{ name: string }>;
    return Array.isArray(json) ? json.map((e) => e.name) : [];
  }

  /** Create or update a file. Fetches the current SHA automatically. */
  async writeFile(path: string, content: string, message: string): Promise<void> {
    const clean = path.replace(/^\/+/, "");
    const sha = await this.getSha(clean);
    const body: Record<string, unknown> = {
      message,
      content: toBase64(content),
    };
    if (sha) body.sha = sha;
    if (this.cfg.branch) body.branch = this.cfg.branch;

    const res = await fetch(`${API}/repos/${this.cfg.repo}/contents/${clean}`, {
      method: "PUT",
      headers: this.headers(),
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(await this.errorText(res, `write ${path}`));
  }

  private async errorText(res: Response, action: string): Promise<string> {
    let detail = "";
    try {
      const json = (await res.json()) as { message?: string };
      detail = json.message ? `: ${json.message}` : "";
    } catch {
      /* ignore non-JSON bodies */
    }
    return `GitHub API ${res.status} on ${action}${detail}`;
  }
}
