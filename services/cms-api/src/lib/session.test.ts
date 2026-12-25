import { describe, expect, it } from "vitest";

import {
  createSessionToken,
  parseCookies,
  serializeCookie,
  verifySessionToken
} from "./session";

const secret = "a-long-test-session-secret-used-only-in-this-test";
const now = Date.UTC(2026, 11, 25, 12, 0, 0);

describe("signed admin sessions", () => {
  it("round-trips a seven-day session", async () => {
    const token = await createSessionToken({ sub: "42", login: "owner" }, secret, now);
    expect(await verifySessionToken(token, secret, now + 1000)).toMatchObject({
      sub: "42",
      login: "owner",
      exp: Math.floor(now / 1000) + 7 * 24 * 3600
    });
  });

  it("rejects a tampered payload or signature", async () => {
    const token = await createSessionToken({ sub: "42", login: "owner" }, secret, now);
    const [payload, signature] = token.split(".");
    const decoded = JSON.parse(Buffer.from(payload!, "base64url").toString("utf8"));
    decoded.login = "attacker";
    const tamperedPayload = Buffer.from(JSON.stringify(decoded)).toString("base64url");
    expect(await verifySessionToken(`${tamperedPayload}.${signature}`, secret, now)).toBeNull();
    expect(await verifySessionToken(`${payload}.AAAA${signature?.slice(4)}`, secret, now)).toBeNull();
    expect(await verifySessionToken(token, `${secret}-wrong`, now)).toBeNull();
  });

  it("rejects an expired or malformed token", async () => {
    const token = await createSessionToken({ sub: "42", login: "owner" }, secret, now);
    expect(await verifySessionToken(token, secret, now + 7 * 24 * 3600 * 1000 + 1)).toBeNull();
    expect(await verifySessionToken("not-a-token", secret, now)).toBeNull();
    expect(await verifySessionToken("", secret, now)).toBeNull();
  });
});

describe("cookie helpers", () => {
  it("parses a Cookie header", () => {
    expect(parseCookies("a=1; vp_session=abc.def; theme=dark")).toEqual({
      a: "1",
      vp_session: "abc.def",
      theme: "dark"
    });
    expect(parseCookies(null)).toEqual({});
  });

  it("sets HttpOnly, Secure, SameSite and Max-Age attributes", () => {
    const cookie = serializeCookie("vp_session", "token", {
      httpOnly: true,
      secure: true,
      sameSite: "Lax",
      path: "/",
      maxAge: 3600
    });
    expect(cookie).toContain("vp_session=token");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Path=/");
    expect(cookie).toContain("Max-Age=3600");
  });
});
