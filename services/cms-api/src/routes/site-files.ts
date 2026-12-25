import { menuConfigSchema, redirectsSchema } from "@voltpath/content-model";
import type { Hono } from "hono";

import type { AppContext } from "../app-context";
import type { AppDependencies } from "../dependencies";
import { AppError } from "../lib/errors";
import { requireUser } from "../lib/route-utils";

export function registerSiteFilesRoutes(app: Hono<AppContext>, deps: AppDependencies): void {
  app.get("/api/menus", async (c) => {
    requireUser(c);
    const value = await deps.siteFilesStore.get("menus");
    if (value === null) throw new AppError(404, "not_found", "The menus file has not been created yet.");
    return c.json({ menus: menuConfigSchema.parse(value) });
  });

  app.put("/api/menus", async (c) => {
    requireUser(c);
    const menus = menuConfigSchema.parse(await c.req.json().catch(() => null));
    await deps.siteFilesStore.commit("menus", menus, "content(site): update menus");
    return c.json({ ok: true, menus });
  });

  app.get("/api/redirects", async (c) => {
    requireUser(c);
    const value = await deps.siteFilesStore.get("redirects");
    if (value === null) throw new AppError(404, "not_found", "The redirects file has not been created yet.");
    return c.json({ redirects: redirectsSchema.parse(value) });
  });

  app.put("/api/redirects", async (c) => {
    requireUser(c);
    const redirects = redirectsSchema.parse(await c.req.json().catch(() => null));
    await deps.siteFilesStore.commit("redirects", redirects, "content(site): update redirects");
    return c.json({ ok: true, redirects });
  });
}
