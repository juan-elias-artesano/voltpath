import { ConfigurationError, UpstreamError } from "../lib/errors";
import { createGitHubAppJwt } from "../lib/github-app";

export interface GitHubTokenOptions {
  appId: string;
  installationId: string;
  privateKeyPem: string;
  fetchImpl?: typeof fetch;
  now?: () => number;
}

export class GitHubAppTokenProvider {
  private cached: { token: string; expiresAtMs: number } | null = null;
  private readonly fetchImpl: typeof fetch;
  private readonly now: () => number;

  constructor(private readonly options: GitHubTokenOptions) {
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.now = options.now ?? Date.now;
  }

  async getToken(): Promise<string> {
    if (this.cached && this.now() < this.cached.expiresAtMs - 60_000) {
      return this.cached.token;
    }
    let jwt: string;
    try {
      jwt = await createGitHubAppJwt(this.options.appId, this.options.privateKeyPem, Math.floor(this.now() / 1000));
    } catch {
      throw new ConfigurationError("The GitHub App private key could not be read. Check GITHUB_APP_PRIVATE_KEY.");
    }

    let response: Response;
    try {
      response = await this.fetchImpl(
        `https://api.github.com/app/installations/${encodeURIComponent(this.options.installationId)}/access_tokens`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${jwt}`,
            Accept: "application/vnd.github+json",
            "User-Agent": "voltpath-cms",
            "X-GitHub-Api-Version": "2022-11-28"
          }
        }
      );
    } catch {
      throw new UpstreamError("GitHub could not be reached to create an installation token.");
    }
    if (!response.ok) {
      throw new ConfigurationError(
        "GitHub rejected the App credentials or installation. Check the App ID, installation ID, private key and repository access."
      );
    }
    const body = (await response.json()) as { token?: unknown; expires_at?: unknown };
    const expiresAtMs = typeof body.expires_at === "string" ? Date.parse(body.expires_at) : Number.NaN;
    if (typeof body.token !== "string" || !body.token || !Number.isFinite(expiresAtMs)) {
      throw new UpstreamError("GitHub returned an unexpected installation-token response.");
    }
    this.cached = { token: body.token, expiresAtMs };
    return body.token;
  }
}
