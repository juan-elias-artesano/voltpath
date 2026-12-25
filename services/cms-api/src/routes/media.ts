import type { Hono } from "hono";

import type { AppContext } from "../app-context";
import type { AppDependencies } from "../dependencies";
import { AppError } from "../lib/errors";
import { requireUser } from "../lib/route-utils";

const OBJECT_KEY = /^\d{4}\/\d{2}\/[a-f0-9-]+\.[a-z0-9]+$/;

export function registerMediaRoutes(app: Hono<AppContext>, deps: AppDependencies): void {
  app.get("/api/media", async (c) => {
    requireUser(c);
    return c.json({ items: await deps.mediaService.list() });
  });

  app.post("/api/media", async (c) => {
    requireUser(c);
    let form: FormData;
    try {
      form = await c.req.formData();
    } catch {
      throw new AppError(400, "invalid_media", "Send a multipart form with file and alt fields.");
    }
    const candidate = form.get("file");
    const alt = form.get("alt");
    if (!candidate || typeof candidate === "string" || typeof candidate.arrayBuffer !== "function") {
      throw new AppError(422, "invalid_media", "Choose an image file to upload.");
    }
    if (typeof alt !== "string") {
      throw new AppError(422, "invalid_media", "Alt text is required for every image.");
    }
    const metadata = await deps.mediaService.upload(candidate as File, alt);
    return c.json(metadata);
  });

  // Locally the media base is /api/media so uploaded files can be previewed without a custom R2 domain.
  // Production PUBLIC_MEDIA_URL points at the R2 custom domain instead.
  app.get("/api/media/*", async (c) => {
    const prefix = "/api/media/";
    let key: string;
    try {
      key = decodeURIComponent(c.req.path.slice(prefix.length));
    } catch {
      return c.json({ error: { code: "not_found", message: "That media file does not exist." } }, 404);
    }
    if (!OBJECT_KEY.test(key)) {
      return c.json({ error: { code: "not_found", message: "That media file does not exist." } }, 404);
    }
    const object = await deps.mediaService.getObject(key);
    if (!object) {
      return c.json({ error: { code: "not_found", message: "That media file does not exist." } }, 404);
    }
    return new Response(object.body, {
      headers: {
        "Content-Type": object.contentType ?? "application/octet-stream",
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff"
      }
    });
  });
}
