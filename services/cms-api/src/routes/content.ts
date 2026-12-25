import {
  isValidSlug,
  parseEntry,
  serializeEntry,
  type EntryKind
} from "@voltpath/content-model";
import type { Hono } from "hono";
import { ZodError } from "zod";

import type { AppContext } from "../app-context";
import type { AppDependencies } from "../dependencies";
import type { EntryFrontmatter, StoredEntry } from "../contracts";
import { fixtureModeEnabled, repoSlug } from "../env";
import { AppError, UpstreamError } from "../lib/errors";
import { requireUser } from "../lib/route-utils";

function kindFrom(value: unknown): EntryKind {
  if (value === "article" || value === "page") return value;
  throw new AppError(422, "invalid_kind", "kind must be either article or page.");
}

function idFrom(value: unknown): string {
  if (typeof value !== "string" || !isValidSlug(value)) {
    throw new AppError(422, "invalid_id", "That entry id is not a valid slug.");
  }
  return value;
}

function payloadFrom(body: unknown): { frontmatter: unknown; body: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError(400, "invalid_body", "Send a JSON object with frontmatter and body.");
  }
  const record = body as Record<string, unknown>;
  if (
    !record.frontmatter ||
    typeof record.frontmatter !== "object" ||
    Array.isArray(record.frontmatter) ||
    typeof record.body !== "string"
  ) {
    throw new AppError(400, "invalid_body", "Send frontmatter as an object and body as a string.");
  }
  return { frontmatter: record.frontmatter, body: record.body };
}

function canonicalEntry(
  kind: EntryKind,
  frontmatter: unknown,
  body: string
): { frontmatter: EntryFrontmatter; body: string; markdown: string } {
  let markdown: string;
  try {
    markdown =
      kind === "article"
        ? serializeEntry("article", frontmatter, body)
        : serializeEntry("page", frontmatter, body);
  } catch (error) {
    if (error instanceof ZodError) throw error;
    throw new AppError(422, "invalid_content", error instanceof Error ? error.message : "The content is not valid.");
  }
  const parsed = parseEntry(kind, markdown);
  return { frontmatter: parsed.frontmatter, body: parsed.body, markdown: parsed.markdown };
}

function isArticle(frontmatter: EntryFrontmatter): frontmatter is Extract<EntryFrontmatter, { topic: string }> {
  return "topic" in frontmatter;
}

interface EntrySummary {
  kind: EntryKind;
  id: string;
  title: string;
  description: string;
  topic: string | null;
  publishedAt: string | null;
  updatedAt: string | null;
  published: boolean;
  hasDraft: boolean;
  draftUpdatedAt: string | null;
}

function summaryFromPublished(entry: StoredEntry, draftUpdatedAt: string | null): EntrySummary {
  const frontmatter = entry.frontmatter;
  return {
    kind: entry.kind,
    id: entry.id,
    title: frontmatter.title,
    description: frontmatter.description,
    topic: isArticle(frontmatter) ? frontmatter.topic : null,
    publishedAt: isArticle(frontmatter) ? frontmatter.publishedAt : null,
    updatedAt: draftUpdatedAt ?? frontmatter.updatedAt ?? null,
    published: true,
    hasDraft: draftUpdatedAt !== null,
    draftUpdatedAt
  };
}

export function registerContentRoutes(app: Hono<AppContext>, deps: AppDependencies): void {
  app.get("/api/entries", async (c) => {
    requireUser(c);
    const kind = kindFrom(c.req.query("kind"));
    const [entries, drafts] = await Promise.all([
      deps.contentStore.list(kind),
      deps.draftStore.list(kind)
    ]);
    const draftsById = new Map(drafts.map((draft) => [draft.id, draft]));
    const publishedIds = new Set<string>();
    const summaries: EntrySummary[] = entries.map((entry) => {
      publishedIds.add(entry.id);
      return summaryFromPublished(entry, draftsById.get(entry.id)?.updatedAt ?? null);
    });
    for (const draft of drafts) {
      if (publishedIds.has(draft.id)) continue;
      const frontmatter = draft.frontmatter;
      summaries.push({
        kind,
        id: draft.id,
        title: frontmatter.title,
        description: frontmatter.description,
        topic: isArticle(frontmatter) ? frontmatter.topic : null,
        publishedAt: isArticle(frontmatter) ? frontmatter.publishedAt : null,
        updatedAt: draft.updatedAt,
        published: false,
        hasDraft: true,
        draftUpdatedAt: draft.updatedAt
      });
    }
    summaries.sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "") || a.title.localeCompare(b.title));
    return c.json({ items: summaries });
  });

  app.get("/api/entries/:kind/:id", async (c) => {
    requireUser(c);
    const kind = kindFrom(c.req.param("kind"));
    const id = idFrom(c.req.param("id"));
    const [draft, committed] = await Promise.all([
      deps.draftStore.get(kind, id),
      deps.contentStore.get(kind, id)
    ]);
    if (!draft && !committed) throw new AppError(404, "not_found", "That entry does not exist yet.");
    const chosen = draft ?? committed!;
    return c.json({
      kind,
      id,
      published: Boolean(committed),
      hasDraft: Boolean(draft),
      frontmatter: chosen.frontmatter,
      body: chosen.body,
      updatedAt: draft?.updatedAt ?? null
    });
  });

  app.put("/api/drafts/:kind/:id", async (c) => {
    requireUser(c);
    const kind = kindFrom(c.req.param("kind"));
    const id = idFrom(c.req.param("id"));
    const body = payloadFrom(await c.req.json().catch(() => null));
    const canonical = canonicalEntry(kind, body.frontmatter, body.body);
    const draft = await deps.draftStore.put(kind, id, {
      frontmatter: canonical.frontmatter,
      body: canonical.body
    });
    return c.json({ ok: true, ...draft });
  });

  app.delete("/api/drafts/:kind/:id", async (c) => {
    requireUser(c);
    const kind = kindFrom(c.req.param("kind"));
    const id = idFrom(c.req.param("id"));
    await deps.draftStore.delete(kind, id);
    return c.json({ ok: true });
  });

  app.post("/api/publish", async (c) => {
    requireUser(c);
    const raw = await c.req.json().catch(() => null);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new AppError(400, "invalid_body", "Send a JSON object with kind, id, frontmatter and body.");
    }
    const record = raw as Record<string, unknown>;
    const kind = kindFrom(record.kind);
    const id = idFrom(record.id);
    const payload = payloadFrom({ frontmatter: record.frontmatter, body: record.body });
    const canonical = canonicalEntry(kind, payload.frontmatter, payload.body);

    let committed: { sha: string };
    try {
      committed = await deps.contentStore.commit(
        kind,
        id,
        canonical.markdown,
        `content(${kind}): publish ${id}`
      );
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new UpstreamError("The content store could not publish this entry. Your draft is still saved; try again later.");
    }

    let cleanupWarning: string | undefined;
    try {
      await deps.draftStore.delete(kind, id);
    } catch {
      cleanupWarning = "Published, but the local draft copy could not be removed. You can discard it later.";
    }
    return c.json({
      ok: true,
      kind,
      id,
      sha: committed.sha,
      ...(cleanupWarning ? { cleanupWarning } : {})
    });
  });

  app.get("/api/settings", (c) => {
    requireUser(c);
    const env = deps.env;
    return c.json({
      repo: repoSlug(env),
      branch: env.GITHUB_BRANCH ?? "main",
      environment: env.ENVIRONMENT ?? "unknown",
      mediaBase: env.PUBLIC_MEDIA_URL ?? "/api/media",
      fixture: fixtureModeEnabled(env),
      githubConfigured: Boolean(
        env.GITHUB_OWNER &&
          env.GITHUB_REPO &&
          env.GITHUB_APP_ID &&
          env.GITHUB_INSTALLATION_ID &&
          env.GITHUB_APP_PRIVATE_KEY
      )
    });
  });
}
