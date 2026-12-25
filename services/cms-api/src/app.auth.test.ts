import { describe, expect, it } from "vitest";

import { createApp, type AppDependencies } from "./app";
import type { Env } from "./types";

const baseEnv: Env = {
  ENVIRONMENT: "development",
  DEV_AUTH: "true",
  CONTENT_BACKEND: "fixture",
  SESSION_SECRET: "local-test-secret-local-test-secret",
  GITHUB_OWNER: "juan-elias-artesano",
  GITHUB_REPO: "voltpath",
  GITHUB_BRANCH: "main",
  PUBLIC_MEDIA_URL: "/api/media"
};

function emptyStore() {
  return {
    list: async () => [],
    get: async () => null,
    commit: async () => ({ sha: "stub" })
  };
}

function deps(env: Partial<Env> = {}, overrides: Partial<AppDependencies> = {}): AppDependencies {
  return {
    env: { ...baseEnv, ...env },
    now: () => new Date("2026-12-25T12:00:00.000Z"),
    randomState: () => "fixed-state-value",
    contentStore: emptyStore(),
    siteFilesStore: {
      get: async () => ({}),
      commit: async () => ({ sha: "stub" })
    },
    draftStore: {
      get: async () => null,
      put: async () => {
        throw new Error("not used");
      },
      delete: async () => undefined,
      list: async () => []
    },
    mediaService: {
      upload: async () => {
        throw new Error("not used");
      },
      list: async () => [],
      getObject: async () => null
    },
    ...overrides
  };
}

const ORIGIN = "https://admin.voltpath.test";
const URL_BASE = `${ORIGIN}/api`;

function sessionCookieFrom(response: Response): string {
  const cookies = response.headers.getSetCookie?.() ?? [response.headers.get("set-cookie") ?? ""];
  const session = cookies.find((cookie) => cookie.startsWith("vp_session="));
  return session?.split(";")[0] ?? "";
}

function stateCookieFrom(response: Response): string {
  const cookies = response.headers.getSetCookie?.() ?? [response.headers.get("set-cookie") ?? ""];
  return cookies.find((cookie) => cookie.startsWith("vp_oauth_state="))?.split(";")[0] ?? "";
}

describe("health and local development guard", () => {
  it("reports configuration flags without exposing any secret value", async () => {
    const app = createApp(deps());
    const response = await app.request(`${URL_BASE}/health`);
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body).toMatchObject({ ok: true, devAuth: true, fixture: true, repo: "juan-elias-artesano/voltpath" });
    expect(JSON.stringify(body)).not.toContain(baseEnv.SESSION_SECRET);
    expect(JSON.stringify(body)).not.toContain("GITHUB_APP_PRIVATE_KEY");
  });

  it("never exposes dev auth or fixtures in production even if legacy env flags are present", async () => {
    const app = createApp(deps({ ENVIRONMENT: "production", DEV_AUTH: "true", CONTENT_BACKEND: "fixture" }));
    const health = await (await app.request(`${URL_BASE}/health`)).json();
    expect(health).toMatchObject({ devAuth: false, fixture: false });
    const login = await app.request(`${URL_BASE}/auth/dev-login`, {
      method: "POST",
      headers: { Origin: ORIGIN }
    });
    expect(login.status).toBe(404);
  });
});

describe("session and mutation boundary", () => {
  it("allows local dev login, exposes the user and clears the session on logout", async () => {
    const app = createApp(deps());
    const login = await app.request(`${URL_BASE}/auth/dev-login`, {
      method: "POST",
      headers: { Origin: ORIGIN }
    });
    expect(login.status).toBe(200);
    const cookie = sessionCookieFrom(login);
    expect(cookie).toMatch(/^vp_session=/);
    expect(login.headers.get("set-cookie")).toContain("HttpOnly");
    expect(login.headers.get("set-cookie")).toContain("Secure");

    const me = await app.request(`${URL_BASE}/auth/me`, { headers: { Cookie: cookie } });
    expect(me.status).toBe(200);
    expect(await me.json()).toMatchObject({ login: "local-preview" });

    const logout = await app.request(`${URL_BASE}/auth/logout`, {
      method: "POST",
      headers: { Origin: ORIGIN, Cookie: cookie }
    });
    expect(logout.status).toBe(200);
    expect(logout.headers.get("set-cookie")).toContain("Max-Age=0");
  });

  it("returns 401 for an unauthenticated /me request and 403 for missing or foreign Origin on mutations", async () => {
    const app = createApp(deps());
    expect((await app.request(`${URL_BASE}/auth/me`)).status).toBe(401);
    expect(
      (await app.request(`${URL_BASE}/auth/dev-login`, { method: "POST" })).status
    ).toBe(403);
    expect(
      (
        await app.request(`${URL_BASE}/auth/dev-login`, {
          method: "POST",
          headers: { Origin: "https://attacker.example" }
        })
      ).status
    ).toBe(403);
  });
});

describe("GitHub OAuth flow in the app", () => {
  const oauthEnv: Partial<Env> = {
    ENVIRONMENT: "production",
    DEV_AUTH: "false",
    GITHUB_CLIENT_ID: "client-id",
    GITHUB_CLIENT_SECRET: "client-secret",
    ALLOWED_GITHUB_LOGIN: "juan-elias-artesano"
  };

  it("rejects an OAuth callback with a missing or mismatched state before contacting GitHub", async () => {
    let calls = 0;
    const app = createApp(
      deps(oauthEnv, {
        fetchImpl: async () => {
          calls += 1;
          return new Response("unexpected", { status: 500 });
        }
      })
    );
    const login = await app.request(`${URL_BASE}/auth/login`, { redirect: "manual" });
    expect(login.status).toBe(302);
    const stateCookie = stateCookieFrom(login);
    expect(stateCookie).toContain("vp_oauth_state=fixed-state-value");
    const bad = await app.request(`${URL_BASE}/auth/callback?code=code&state=wrong`, {
      redirect: "manual",
      headers: { Cookie: stateCookie }
    });
    expect(bad.status).toBe(400);
    expect(calls).toBe(0);
  });

  it("logs in an allowlisted user after exchanging the code and fetching the GitHub profile", async () => {
    const seen: string[] = [];
    const app = createApp(
      deps(oauthEnv, {
        fetchImpl: async (input, init) => {
          const url = String(input);
          seen.push(url);
          if (url.includes("/login/oauth/access_token")) {
            return Response.json({ access_token: "gh-user-token", token_type: "bearer" });
          }
          if (url === "https://api.github.com/user") {
            expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer gh-user-token");
            return Response.json({ id: 4242, login: "juan-elias-artesano" });
          }
          return new Response("unexpected URL", { status: 500 });
        }
      })
    );
    const login = await app.request(`${URL_BASE}/auth/login`, { redirect: "manual" });
    const stateCookie = stateCookieFrom(login);
    const callback = await app.request(`${URL_BASE}/auth/callback?code=code123&state=fixed-state-value`, {
      redirect: "manual",
      headers: { Cookie: stateCookie }
    });
    expect(callback.status).toBe(302);
    expect(callback.headers.get("location")).toBe("/");
    const session = sessionCookieFrom(callback);
    expect(session).toMatch(/^vp_session=/);
    const me = await app.request(`${URL_BASE}/auth/me`, { headers: { Cookie: session } });
    expect(me.status).toBe(200);
    expect(await me.json()).toMatchObject({ login: "juan-elias-artesano", id: 4242 });
    expect(seen).toContain("https://api.github.com/user");
    expect(seen.some((url) => url.includes("login/oauth/access_token"))).toBe(true);
  });

  it("does not log in a GitHub account that is not the exact allowlisted login", async () => {
    const app = createApp(
      deps(oauthEnv, {
        fetchImpl: async (input) =>
          String(input).includes("/login/oauth/access_token")
            ? Response.json({ access_token: "gh-user-token" })
            : Response.json({ id: 999, login: "Juan-Elías-Artesano" })
      })
    );
    const login = await app.request(`${URL_BASE}/auth/login`, { redirect: "manual" });
    const callback = await app.request(`${URL_BASE}/auth/callback?code=code123&state=fixed-state-value`, {
      redirect: "manual",
      headers: { Cookie: stateCookieFrom(login) }
    });
    expect(callback.status).toBe(403);
    expect(sessionCookieFrom(callback)).toBe("");
  });
});
