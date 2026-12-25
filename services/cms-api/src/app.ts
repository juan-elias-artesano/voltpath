import { Hono } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { ZodError } from "zod";

import type { AppContext } from "./app-context";
import type { AppDependencies } from "./dependencies";
import { devAuthEnabled, fixtureModeEnabled, repoSlug } from "./env";
import { AppError, errorBody, validationFields } from "./lib/errors";
import {
  createSessionToken,
  sessionFromRequest,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
} from "./lib/session";
import { registerContentRoutes } from "./routes/content";
import { registerMediaRoutes } from "./routes/media";
import { registerSiteFilesRoutes } from "./routes/site-files";

const STATE_COOKIE = "vp_oauth_state";
const STATE_TTL_SECONDS = 10 * 60;

function githubOAuthConfig(env: AppDependencies["env"]) {
  const clientId = env.GITHUB_CLIENT_ID;
  const clientSecret = env.GITHUB_CLIENT_SECRET;
  const allowedLogin = env.ALLOWED_GITHUB_LOGIN ?? env.GITHUB_OWNER;
  if (!clientId || !clientSecret || !allowedLogin) return null;
  return { clientId, clientSecret, allowedLogin };
}

export function createApp(deps: AppDependencies): Hono<AppContext> {
  const app = new Hono<AppContext>();
  const now = deps.now ?? (() => new Date());
  const nowMs = () => now().getTime();
  const fetchImpl = deps.fetchImpl ?? fetch;
  const secret = deps.env.SESSION_SECRET;

  app.use("/api/*", async (c, next) => {
    c.set("user", await sessionFromRequest(c.req.raw, secret, nowMs()));
    await next();
    if (!c.res.headers.has("Cache-Control")) c.header("Cache-Control", "no-store");
  });

  app.use("/api/*", async (c, next) => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(c.req.method)) {
      const origin = c.req.header("Origin");
      if (!origin || origin !== new URL(c.req.url).origin) {
        return c.json(errorBody("forbidden_origin", "This request must come from the admin site's own origin."), 403);
      }
    }
    await next();
  });

  const secureCookie = (url: string) => url.startsWith("https://") || deps.env.ENVIRONMENT === "production";

  app.get("/api/health", (c) =>
    c.json({
      ok: true,
      environment: deps.env.ENVIRONMENT ?? "unknown",
      repo: repoSlug(deps.env),
      devAuth: devAuthEnabled(deps.env),
      fixture: fixtureModeEnabled(deps.env)
    })
  );

  app.get("/api/auth/me", (c) => {
    const user = c.get("user");
    if (!user) return c.json(errorBody("unauthenticated", "Sign in to continue."), 401);
    return c.json({
      login: user.login,
      sub: user.sub,
      ...(user.id === undefined ? {} : { id: user.id })
    });
  });

  app.get("/api/auth/login", (c) => {
    const config = githubOAuthConfig(deps.env);
    if (!config || !secret) {
      return c.json(errorBody("not_configured", "GitHub sign-in is not configured on this Worker yet."), 503);
    }
    const state = deps.randomState?.() ?? crypto.randomUUID();
    setCookie(c, STATE_COOKIE, state, {
      httpOnly: true,
      secure: secureCookie(c.req.url),
      sameSite: "Lax",
      path: "/",
      maxAge: STATE_TTL_SECONDS
    });
    const redirectUri = new URL("/api/auth/callback", c.req.url).toString();
    const authorize = new URL("https://github.com/login/oauth/authorize");
    authorize.searchParams.set("client_id", config.clientId);
    authorize.searchParams.set("redirect_uri", redirectUri);
    authorize.searchParams.set("state", state);
    return c.redirect(authorize.toString(), 302);
  });

  app.get("/api/auth/callback", async (c) => {
    const config = githubOAuthConfig(deps.env);
    if (!config || !secret) {
      return c.json(errorBody("not_configured", "GitHub sign-in is not configured on this Worker yet."), 503);
    }
    const code = c.req.query("code");
    const state = c.req.query("state");
    const storedState = getCookie(c, STATE_COOKIE);
    if (!code || !state || !storedState || state !== storedState) {
      return c.json(errorBody("invalid_oauth_state", "The GitHub sign-in request could not be verified. Please try again."), 400);
    }

    const redirectUri = new URL("/api/auth/callback", c.req.url).toString();
    let accessToken: string | undefined;
    let githubUser: { id: number; login: string } | undefined;
    try {
      const tokenResponse = await fetchImpl("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": "voltpath-cms"
        },
        body: new URLSearchParams({
          client_id: config.clientId,
          client_secret: config.clientSecret,
          code,
          redirect_uri: redirectUri
        }).toString()
      });
      if (!tokenResponse.ok) throw new Error(`token endpoint returned ${tokenResponse.status}`);
      const tokenBody = (await tokenResponse.json()) as { access_token?: string };
      accessToken = tokenBody.access_token;
      if (!accessToken) throw new Error("token exchange returned no access token");

      const userResponse = await fetchImpl("https://api.github.com/user", {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "voltpath-cms"
        }
      });
      if (!userResponse.ok) throw new Error(`user endpoint returned ${userResponse.status}`);
      const userBody = (await userResponse.json()) as { id?: unknown; login?: unknown };
      if (typeof userBody.id !== "number" || typeof userBody.login !== "string") {
        throw new Error("user endpoint returned an unexpected shape");
      }
      githubUser = { id: userBody.id, login: userBody.login };
    } catch (error) {
      console.error("GitHub OAuth exchange failed", error instanceof Error ? error.message : "unknown error");
      return c.json(errorBody("github_auth_failed", "GitHub sign-in could not be completed. Please try again."), 502);
    }

    if (githubUser.login !== config.allowedLogin) {
      return c.json(errorBody("not_allowed", "This GitHub account is not allowed to administer VoltPath."), 403);
    }

    const token = await createSessionToken(
      { sub: String(githubUser.id), login: githubUser.login, id: githubUser.id },
      secret,
      nowMs()
    );
    setCookie(c, STATE_COOKIE, "", {
      httpOnly: true,
      secure: secureCookie(c.req.url),
      sameSite: "Lax",
      path: "/",
      maxAge: 0
    });
    setCookie(c, SESSION_COOKIE, token, {
      httpOnly: true,
      secure: secureCookie(c.req.url),
      sameSite: "Lax",
      path: "/",
      maxAge: SESSION_TTL_SECONDS
    });
    return c.redirect("/", 302);
  });

  app.post("/api/auth/dev-login", async (c) => {
    if (!devAuthEnabled(deps.env) || !secret) {
      return c.json(errorBody("not_found", "Not found."), 404);
    }
    const token = await createSessionToken(
      { sub: "dev-local", login: "local-preview" },
      secret,
      nowMs()
    );
    setCookie(c, SESSION_COOKIE, token, {
      httpOnly: true,
      secure: secureCookie(c.req.url),
      sameSite: "Lax",
      path: "/",
      maxAge: SESSION_TTL_SECONDS
    });
    return c.json({ ok: true, login: "local-preview" });
  });

  app.post("/api/auth/logout", (c) => {
    setCookie(c, SESSION_COOKIE, "", {
      httpOnly: true,
      secure: secureCookie(c.req.url),
      sameSite: "Lax",
      path: "/",
      maxAge: 0
    });
    return c.json({ ok: true });
  });

  registerContentRoutes(app, deps);
  registerSiteFilesRoutes(app, deps);
  registerMediaRoutes(app, deps);

  app.notFound((c) => {
    if (c.req.path.startsWith("/api/")) {
      return c.json(errorBody("not_found", "That API route does not exist."), 404);
    }
    return c.text("Not found", 404);
  });

  app.onError((error, c) => {
    if (error instanceof AppError) {
      return c.json(errorBody(error.code, error.message), error.status as 400);
    }
    if (error instanceof ZodError) {
      return c.json(
        errorBody("validation_error", "Check the highlighted fields and try again.", validationFields(error)),
        422
      );
    }
    console.error("Unhandled CMS error", error instanceof Error ? error.name : "unknown error");
    return c.json(errorBody("internal_error", "The server could not complete that request."), 500);
  });

  return app;
}

export type { AppDependencies } from "./dependencies";
