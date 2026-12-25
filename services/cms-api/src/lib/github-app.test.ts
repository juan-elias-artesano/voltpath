import { describe, expect, it } from "vitest";

import { createGitHubAppJwt } from "./github-app";

function pemFromBytes(bytes: ArrayBuffer): string {
  const base64 = Buffer.from(bytes).toString("base64");
  return `-----BEGIN PRIVATE KEY-----\n${base64.match(/.{1,64}/g)?.join("\n")}\n-----END PRIVATE KEY-----`;
}

describe("GitHub App JWT", () => {
  it("creates a verifiable RS256 token with issued-at, expiry and issuer claims", async () => {
    const keys = await crypto.subtle.generateKey(
      {
        name: "RSASSA-PKCS1-v1_5",
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: "SHA-256"
      },
      true,
      ["sign", "verify"]
    );
    const pem = pemFromBytes(await crypto.subtle.exportKey("pkcs8", keys.privateKey));
    const now = 1_800_000_000;
    const token = await createGitHubAppJwt("123456", pem, now);
    const [header, payload, signature] = token.split(".");
    expect(JSON.parse(Buffer.from(header!, "base64url").toString("utf8"))).toEqual({ alg: "RS256", typ: "JWT" });
    expect(JSON.parse(Buffer.from(payload!, "base64url").toString("utf8"))).toEqual({
      iat: now - 60,
      exp: now + 540,
      iss: "123456"
    });
    const valid = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      keys.publicKey,
      Buffer.from(signature!, "base64url"),
      new TextEncoder().encode(`${header}.${payload}`)
    );
    expect(valid).toBe(true);
  });
});
