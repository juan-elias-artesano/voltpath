import { describe, expect, it } from "vitest";

import { ConflictError } from "../lib/errors";
import { GitHubAppTokenProvider } from "./github-token";
import { GitHubClient } from "./github-client";

describe("GitHub App installation token provider", () => {
  it("mints an installation token and caches it until shortly before expiry", async () => {
    let now = 1_800_000_000_000;
    let requests = 0;
    const provider = new GitHubAppTokenProvider(
      {
        appId: "123",
        installationId: "456",
        privateKeyPem: await testKeyPem(),
        fetchImpl: async (_input, init) => {
          requests += 1;
          const auth = new Headers(init?.headers).get("Authorization");
          expect(auth?.startsWith("Bearer ")).toBe(true);
          return Response.json({
            token: `installation-token-${requests}`,
            expires_at: new Date(now + 60 * 60 * 1000).toISOString()
          });
        },
        now: () => now
      }
    );
    expect(await provider.getToken()).toBe("installation-token-1");
    now += 10 * 60 * 1000;
    expect(await provider.getToken()).toBe("installation-token-1");
    expect(requests).toBe(1);
    now += 55 * 60 * 1000;
    expect(await provider.getToken()).toBe("installation-token-2");
    expect(requests).toBe(2);
  });
});

async function testKeyPem(): Promise<string> {
  const keys = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"]
  );
  const base64 = Buffer.from(await crypto.subtle.exportKey("pkcs8", keys.privateKey)).toString("base64");
  return `-----BEGIN PRIVATE KEY-----\n${base64.match(/.{1,64}/g)?.join("\n")}\n-----END PRIVATE KEY-----`;
}

function clientWith(handler: (url: string, init?: RequestInit) => Promise<Response>) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const client = new GitHubClient({
    owner: "juan-elias-artesano",
    repo: "voltpath",
    branch: "main",
    token: async () => "secret-token-value",
    fetchImpl: async (input, init) => {
      calls.push({ url: String(input), init });
      return handler(String(input), init);
    }
  });
  return { client, calls };
}

describe("GitHub contents client", () => {
  it("reads and decodes a file with authenticated headers", async () => {
    const { client, calls } = clientWith(async (url) => {
      expect(url).toContain("/repos/juan-elias-artesano/voltpath/contents/apps/web/src/content/articles/guide.md");
      return Response.json({
        type: "file",
        sha: "file-sha",
        content: Buffer.from("---\ntitle: A\n---\nBody").toString("base64"),
        encoding: "base64"
      });
    });
    const file = await client.getFile("apps/web/src/content/articles/guide.md");
    expect(file).toEqual({ sha: "file-sha", content: "---\ntitle: A\n---\nBody" });
    expect(new Headers(calls[0]?.init?.headers).get("Authorization")).toBe("Bearer secret-token-value");
  });

  it("returns null for a missing file and [] for a missing directory", async () => {
    const { client } = clientWith(async () => new Response("{}", { status: 404 }));
    expect(await client.getFile("apps/web/src/content/articles/missing.md")).toBeNull();
    expect(await client.listDirectory("apps/web/src/content/articles")).toEqual([]);
  });

  it("creates without sha and updates with the existing sha", async () => {
    const bodies: Record<string, unknown>[] = [];
    const { client } = clientWith(async (_url, init) => {
      bodies.push(JSON.parse(String(init?.body)));
      return Response.json({ commit: { sha: "commit-sha" } });
    });
    await client.putFile("path/a.md", "hello", "create it");
    await client.putFile("path/a.md", "hello again", "update it", "old-sha");
    expect(bodies[0]).toMatchObject({ message: "create it", branch: "main" });
    expect(bodies[0]).not.toHaveProperty("sha");
    expect(bodies[1]).toMatchObject({ message: "update it", branch: "main", sha: "old-sha" });
    expect(Buffer.from(String(bodies[0]?.content), "base64").toString("utf8")).toBe("hello");
  });

  it("maps stale-write conflicts and never puts the token in an error message", async () => {
    const conflict = clientWith(async () => new Response("sha does not match", { status: 409 }));
    await expect(conflict.client.putFile("path/a.md", "hello", "update", "stale-sha")).rejects.toBeInstanceOf(ConflictError);

    const denied = clientWith(async () => new Response("bad credentials secret-token-value", { status: 401 }));
    const error = await denied.client.getFile("path/a.md").then(
      () => null,
      (reason: unknown) => reason as Error
    );
    expect(error?.message).not.toContain("secret-token-value");
    expect(error?.message).toMatch(/GitHub App|permission/i);
  });
});
