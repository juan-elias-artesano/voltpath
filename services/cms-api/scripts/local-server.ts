import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { fileURLToPath } from "node:url";

import { createApp } from "../src/app";
import type { Env } from "../src/types";
import { createDependencies } from "../src/wiring";
import { LocalD1, LocalR2 } from "./local-bindings";

// Wrangler's workerd runtime cannot start in this sandbox (it fails while creating
// its local email-store directory). This Node preview runs the exact same Hono
// app and real D1DraftStore/D1MediaService classes against tiny local D1/R2 shims.
// Production and the deployment guide still use Wrangler + real Cloudflare bindings.
const migrationPath = fileURLToPath(new URL("../migrations/0001_initial.sql", import.meta.url));
const adminDist = fileURLToPath(new URL("../../../apps/admin/dist/", import.meta.url));
const port = Number(process.env.PORT ?? 8787);

const localD1 = new LocalD1(":memory:", migrationPath);
const localR2 = new LocalR2();

const env: Env = {
  ENVIRONMENT: "development",
  DEV_AUTH: "true",
  CONTENT_BACKEND: "fixture",
  SESSION_SECRET: process.env.SESSION_SECRET ?? "local-preview-session-secret-not-for-production-7f1c9a3e",
  PUBLIC_MEDIA_URL: "/api/media",
  GITHUB_OWNER: "juan-elias-artesano",
  GITHUB_REPO: "voltpath",
  GITHUB_BRANCH: "main",
  DB: localD1 as unknown as D1Database,
  MEDIA: localR2 as unknown as R2Bucket
};

const apiApp = createApp(createDependencies(env));
const previewApp = new Hono();

previewApp.all("/api/*", (c) => apiApp.fetch(c.req.raw, env));
previewApp.use("/assets/*", serveStatic({ root: adminDist }));
previewApp.get("*", serveStatic({ root: adminDist, path: "index.html" }));

serve({ fetch: previewApp.fetch, hostname: "127.0.0.1", port }, (info) => {
  console.log(`VoltPath admin local preview: http://127.0.0.1:${info.port}/`);
  console.log(`Admin assets: ${adminDist}`);
  console.log("Fixture content, drafts and media live in this process only. Restart to reset.");
});
