import { decodeBase64Text, encodeBase64Text } from "../lib/encoding";
import { ConflictError, ConfigurationError, UpstreamError } from "../lib/errors";

export interface GitHubClientOptions {
  owner: string;
  repo: string;
  branch: string;
  token: () => Promise<string>;
  fetchImpl?: typeof fetch;
}

export interface GitHubFile {
  sha: string;
  content: string;
}

export interface GitHubDirectoryItem {
  name: string;
  path: string;
  type: string;
}

function escapePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

export class GitHubClient {
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: GitHubClientOptions) {
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  private async request(path: string, init: RequestInit = {}): Promise<Response> {
    const token = await this.options.token();
    let response: Response;
    try {
      response = await this.fetchImpl(`https://api.github.com${path}`, {
        ...init,
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "voltpath-cms",
          "X-GitHub-Api-Version": "2022-11-28",
          ...(init.headers ?? {})
        }
      });
    } catch {
      throw new UpstreamError("GitHub could not be reached. Try again when the connection is available.");
    }
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new ConfigurationError(
          "GitHub rejected the App credentials or permissions. Check that the App is installed on this repository with Contents read and write access."
        );
      }
      if (response.status === 404) {
        throw new UpstreamError("The configured GitHub repository or path was not found.");
      }
      throw new UpstreamError(`GitHub API returned HTTP ${response.status}.`);
    }
    return response;
  }

  private contentsPath(path: string): string {
    const { owner, repo } = this.options;
    return `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${escapePath(path)}`;
  }

  async getFile(path: string): Promise<GitHubFile | null> {
    let response: Response;
    try {
      response = await this.request(`${this.contentsPath(path)}?ref=${encodeURIComponent(this.options.branch)}`);
    } catch (error) {
      // A 404 on the contents API means "not created yet" for our purpose.
      if (error instanceof UpstreamError && /HTTP 404|not found/i.test(error.message)) return null;
      throw error;
    }
    const body = (await response.json()) as { type?: string; content?: string; sha?: string; encoding?: string };
    if (body.type !== "file" || typeof body.sha !== "string" || typeof body.content !== "string") {
      throw new UpstreamError("GitHub returned an unexpected file response.");
    }
    try {
      return { sha: body.sha, content: decodeBase64Text(body.content) };
    } catch {
      throw new UpstreamError("A file in the repository could not be decoded as UTF-8.");
    }
  }

  async listDirectory(path: string): Promise<GitHubDirectoryItem[]> {
    let response: Response;
    try {
      response = await this.request(
        `${this.contentsPath(path)}?ref=${encodeURIComponent(this.options.branch)}`
      );
    } catch (error) {
      if (error instanceof UpstreamError && /HTTP 404|not found/i.test(error.message)) return [];
      throw error;
    }
    const body: unknown = await response.json();
    if (!Array.isArray(body)) {
      throw new UpstreamError("The configured content directory was not found in GitHub.");
    }
    return body
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
      .filter((item) => item.type === "file" && typeof item.name === "string" && typeof item.path === "string")
      .map((item) => ({ name: String(item.name), path: String(item.path), type: String(item.type) }));
  }

  async putFile(path: string, content: string, message: string, sha?: string): Promise<{ sha: string }> {
    const { owner, repo, branch } = this.options;
    let response: Response;
    try {
      response = await this.request(this.contentsPath(path), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          content: encodeBase64Text(content),
          branch,
          ...(sha ? { sha } : {})
        })
      });
    } catch (error) {
      if (error instanceof ConfigurationError) throw error;
      if (error instanceof UpstreamError) {
        const status = /HTTP (\d+)/.exec(error.message)?.[1];
        if (status === "409" || status === "422") throw new ConflictError();
      }
      throw error;
    }
    const body = (await response.json()) as { commit?: { sha?: unknown } };
    if (typeof body.commit?.sha !== "string") throw new UpstreamError("GitHub did not return a commit identifier.");
    return { sha: body.commit.sha };
  }
}
