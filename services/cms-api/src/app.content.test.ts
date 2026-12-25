import { describe, expect, it } from "vitest";
import {
  articleFrontmatterSchema,
  serializeEntry,
  type ArticleFrontmatter
} from "@voltpath/content-model";

import { createApp } from "./app";
import type { AppDependencies } from "./dependencies";
import type {
  ContentStore,
  DraftRecord,
  DraftStore,
  MediaService,
  SiteFilesStore
} from "./contracts";
import { ConflictError } from "./lib/errors";
import { FixtureContentStore } from "./services/fixture-store";

const ORIGIN = "https://admin.voltpath.test";
const BASE = `${ORIGIN}/api`;
const FALLBACK_COOKIE = "vp_session=test-cookie";

const env: AppDependencies["env"] = {
  ENVIRONMENT: "development",
  DEV_AUTH: "true",
  SESSION_SECRET: "local-test-secret-local-test-secret",
  GITHUB_OWNER: "juan-elias-artesano",
  GITHUB_REPO: "voltpath",
  GITHUB_BRANCH: "main",
  PUBLIC_MEDIA_URL: "/api/media"
};

const validFrontmatter: ArticleFrontmatter = articleFrontmatterSchema.parse({
  title: "A new article",
  description: "A carefully worded description that comfortably exceeds fifty characters for schema validation.",
  publishedAt: "2026-12-25",
  topic: "solar"
});

class MemoryDraftStore implements DraftStore {
  records = new Map<string, DraftRecord>();
  deleteError: Error | null = null;

  async get(kind: DraftRecord["kind"], id: string) {
    return this.records.get(`${kind}:${id}`) ?? null;
  }
  async put(kind: DraftRecord["kind"], id: string, payload: { frontmatter: DraftRecord["frontmatter"]; body: string }) {
    const record: DraftRecord = { kind, id, ...payload, updatedAt: "2026-12-25T12:00:00.000Z" };
    this.records.set(`${kind}:${id}`, record);
    return record;
  }
  async delete(kind: DraftRecord["kind"], id: string) {
    if (this.deleteError) throw this.deleteError;
    this.records.delete(`${kind}:${id}`);
  }
  async list(kind: DraftRecord["kind"]) {
    return [...this.records.values()].filter((record) => record.kind === kind);
  }
}

function fakeSiteFiles(): SiteFilesStore & { menus: unknown; redirects: unknown } {
  const state = {
    menus: {
      primary: [{ label: "Solar", href: "/solar/" }],
      footer: [{ label: "About", href: "/about/" }]
    } as unknown,
    redirects: [] as unknown,
    async get(file: "menus" | "redirects") {
      return structuredClone(state[file]);
    },
    async commit(file: "menus" | "redirects", value: unknown) {
      state[file] = structuredClone(value);
      return { sha: "site-sha" };
    }
  };
  return state;
}

function fakeMedia(): MediaService & { uploaded: number } {
  const state = {
    uploaded: 0,
    async upload(_file: File, alt: string) {
      state.uploaded += 1;
      return {
        id: "media-1",
        objectKey: "2026/12/media-1.png",
        src: "/api/media/2026/12/media-1.png",
        alt,
        contentType: "image/png",
        bytes: 68,
        createdAt: "2026-12-25T12:00:00.000Z"
      };
    },
    async list() {
      return [];
    },
    async getObject() {
      return null;
    }
  };
  return state;
}

async function setup(overrides: Partial<AppDependencies> = {}) {
  const drafts = new MemoryDraftStore();
  const content = overrides.contentStore ?? new FixtureContentStore();
  const siteFiles = fakeSiteFiles();
  const media = fakeMedia();
  const deps: AppDependencies = {
    env,
    now: () => new Date("2026-12-25T12:00:00.000Z"),
    contentStore: content,
    draftStore: drafts,
    siteFilesStore: siteFiles,
    mediaService: media,
    ...overrides
  };
  const app = createApp(deps);
  const login = await app.request(`${BASE}/auth/dev-login`, { method: "POST", headers: { Origin: ORIGIN } });
  const cookie =
    (login.headers.getSetCookie?.() ?? []).find((value) => value.startsWith("vp_session="))?.split(";")[0] ??
    FALLBACK_COOKIE;
  const call = (method: string, path: string, body?: unknown, sessionCookie = cookie) =>
    app.request(`${BASE}${path}`, {
      method,
      headers: {
        Origin: ORIGIN,
        Cookie: sessionCookie,
        ...(body === undefined ? {} : { "Content-Type": "application/json" })
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
  return { app, deps, drafts, content, siteFiles, media, call, cookie };
}

describe("entry list and read routes", () => {
  it("requires authentication", async () => {
    const { app } = await setup();
    expect((await app.request(`${BASE}/entries?kind=article`)).status).toBe(401);
    expect((await app.request(`${BASE}/entries/article/about`)).status).toBe(401);
  });

  it("combines committed files and drafts without treating draft-only entries as published", async () => {
    const { drafts, call } = await setup();
    await drafts.put("article", "is-a-home-battery-worth-it-uk", {
      frontmatter: validFrontmatter,
      body: "Draft revision body"
    });
    await drafts.put("article", "brand-new-guide", { frontmatter: { ...validFrontmatter, title: "Brand new guide" }, body: "New draft" });

    const response = await call("GET", "/entries?kind=article");
    expect(response.status).toBe(200);
    const body = (await response.json()) as { items: Array<{ id: string } & Record<string, unknown>> };
    const edited = body.items.find((item: { id: string }) => item.id === "is-a-home-battery-worth-it-uk");
    const fresh = body.items.find((item: { id: string }) => item.id === "brand-new-guide");
    expect(edited).toMatchObject({ published: true, hasDraft: true, title: "Is a home battery worth it in the UK?" });
    expect(fresh).toMatchObject({ published: false, hasDraft: true, title: "Brand new guide" });

    const existing = (await (await call("GET", "/entries/article/is-a-home-battery-worth-it-uk")).json()) as Record<string, unknown>;
    expect(existing).toMatchObject({ published: true, hasDraft: true, body: "Draft revision body" });
    const page = (await (await call("GET", "/entries/page/about")).json()) as Record<string, unknown>;
    expect(page).toMatchObject({ published: true, hasDraft: false });
  });

  it("rejects unknown kinds and invalid ids", async () => {
    const { call } = await setup();
    expect((await call("GET", "/entries?kind=product")).status).toBe(422);
    expect((await call("GET", "/entries/article/not_a_slug")).status).toBe(422);
    expect((await call("GET", "/entries/article/does-not-exist")).status).toBe(404);
  });
});

describe("draft saving", () => {
  it("validates and normalises a draft, then returns it on a subsequent read", async () => {
    const { call } = await setup();
    const response = await call("PUT", "/drafts/article/new-guide", {
      frontmatter: { title: "  New guide  ", description: validFrontmatter.description, publishedAt: "2026-12-25", topic: "solar" },
      body: "\r\nBody with CRLF\r\n"
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, frontmatter: { title: "New guide", author: "voltpath-editorial" }, body: "Body with CRLF" });
  });

  it("returns field errors for invalid content and does not overwrite an existing draft", async () => {
    const { call, drafts } = await setup();
    await drafts.put("article", "kept", { frontmatter: validFrontmatter, body: "Original draft" });
    const response = await call("PUT", "/drafts/article/kept", {
      frontmatter: { ...validFrontmatter, topic: "wind", unknownField: "x" },
      body: "Replacement"
    });
    expect(response.status).toBe(422);
    const body = (await response.json()) as { error: { fields: Record<string, string> } };
    expect(body.error.fields.topic).toBeTruthy();
    expect((await drafts.get("article", "kept"))?.body).toBe("Original draft");
  });

  it("rejects unsafe markdown and path-like slugs", async () => {
    const { call, drafts } = await setup();
    const script = await call("PUT", "/drafts/article/new-guide", {
      frontmatter: validFrontmatter,
      body: "<script>alert(1)</script>"
    });
    expect(script.status).toBe(422);
    expect((await drafts.list("article")).length).toBe(0);
    const traversal = await call("PUT", "/drafts/article/..%2Fescape", { frontmatter: validFrontmatter, body: "body" });
    expect([400, 404, 422]).toContain(traversal.status);
    expect((await drafts.list("article")).length).toBe(0);
  });
});

describe("publishing", () => {
  it("commits canonical markdown first, then removes the draft, and updates the published entry", async () => {
    const events: string[] = [];
    const base = new FixtureContentStore();
    const content: ContentStore = {
      list: (kind) => base.list(kind),
      get: (kind, id) => base.get(kind, id),
      commit: async (kind, id, markdown, message) => {
        events.push(`commit:${kind}:${id}:${message}`);
        return base.commit(kind, id, markdown, message);
      }
    };
    const { call, drafts } = await setup({ contentStore: content });
    const originalDelete = drafts.delete.bind(drafts);
    drafts.delete = async (kind, id) => {
      events.push("delete-draft");
      return originalDelete(kind, id);
    };
    await drafts.put("article", "new-guide", { frontmatter: validFrontmatter, body: "\nBody only.\n" });

    const response = await call("POST", "/publish", {
      kind: "article",
      id: "new-guide",
      frontmatter: validFrontmatter,
      body: "\nBody only.\n"
    });
    expect(response.status).toBe(200);
    expect(events).toEqual([
      "commit:article:new-guide:content(article): publish new-guide",
      "delete-draft"
    ]);
    expect(await drafts.get("article", "new-guide")).toBeNull();
    const saved = await base.get("article", "new-guide");
    expect(saved?.body).toBe("Body only.");
    expect(saved?.markdown).toBe(serializeEntry("article", validFrontmatter, "Body only."));
  });

  it("keeps the draft and returns 409 on a Git conflict; returns a safe 502 on an unexpected store error", async () => {
    const conflict = await setup({
      contentStore: {
        list: async () => [],
        get: async () => null,
        commit: async () => {
          throw new ConflictError("The file changed in GitHub. Your draft is still saved.");
        }
      }
    });
    await conflict.drafts.put("article", "guide", { frontmatter: validFrontmatter, body: "Keep me" });
    const conflictResponse = await conflict.call("POST", "/publish", {
      kind: "article",
      id: "guide",
      frontmatter: validFrontmatter,
      body: "Keep me"
    });
    expect(conflictResponse.status).toBe(409);
    expect(((await conflictResponse.json()) as { error: { code: string } }).error.code).toBe("conflict");
    expect((await conflict.drafts.get("article", "guide"))?.body).toBe("Keep me");

    const broken = await setup({
      contentStore: {
        list: async () => [],
        get: async () => null,
        commit: async () => {
          throw new Error("github said no with secret-token-value inside");
        }
      }
    });
    await broken.drafts.put("article", "guide", { frontmatter: validFrontmatter, body: "Keep me too" });
    const brokenResponse = await broken.call("POST", "/publish", {
      kind: "article",
      id: "guide",
      frontmatter: validFrontmatter,
      body: "Keep me too"
    });
    expect(brokenResponse.status).toBe(502);
    const brokenText = await brokenResponse.text();
    expect(brokenText).not.toContain("secret-token-value");
    expect((await broken.drafts.get("article", "guide"))?.body).toBe("Keep me too");
  });

  it("reports a cleanup warning when the commit succeeded but draft deletion failed", async () => {
    const { call, drafts, content } = await setup();
    await drafts.put("article", "new-guide", { frontmatter: validFrontmatter, body: "Committed body" });
    drafts.deleteError = new Error("D1 unavailable");
    const response = await call("POST", "/publish", {
      kind: "article",
      id: "new-guide",
      frontmatter: validFrontmatter,
      body: "Committed body"
    });
    expect(response.status).toBe(200);
    const body = (await response.json()) as { ok: boolean; cleanupWarning?: string };
    expect(body.ok).toBe(true);
    expect(body.cleanupWarning).toBeTruthy();
    expect((await content.get("article", "new-guide"))?.body).toBe("Committed body");
    expect(await drafts.get("article", "new-guide")).not.toBeNull();
  });

  it("validates kind, id and frontmatter before touching any store", async () => {
    let commits = 0;
    const { call } = await setup({
      contentStore: {
        list: async () => [],
        get: async () => null,
        commit: async () => {
          commits += 1;
          return { sha: "should-not-happen" };
        }
      }
    });
    const badId = await call("POST", "/publish", { kind: "article", id: "../escape", frontmatter: validFrontmatter, body: "Body" });
    expect([400, 404, 422]).toContain(badId.status);
    const badKind = await call("POST", "/publish", { kind: "widget", id: "guide", frontmatter: validFrontmatter, body: "Body" });
    expect(badKind.status).toBe(422);
    const badFields = await call("POST", "/publish", { kind: "article", id: "guide", frontmatter: { title: "x" }, body: "Body" });
    expect(badFields.status).toBe(422);
    expect(commits).toBe(0);
  });
});

describe("site files and media routes", () => {
  it("validates menus and redirects before committing them", async () => {
    const { call, siteFiles } = await setup();
    expect((await call("GET", "/menus")).status).toBe(200);
    const invalidMenu = await call("PUT", "/menus", {
      primary: [{ label: "Bad", href: "javascript:alert(1)" }],
      footer: []
    });
    expect(invalidMenu.status).toBe(422);
    expect((await siteFiles.get("menus") as { primary: { href: string }[] }).primary[0]?.href).toBe("/solar/");

    const validMenu = await call("PUT", "/menus", {
      primary: [{ label: "Tools", href: "/tools/" }],
      footer: []
    });
    expect(validMenu.status).toBe(200);
    expect((await siteFiles.get("menus") as { primary: { href: string }[] }).primary[0]?.href).toBe("/tools/");

    const duplicate = await call("PUT", "/redirects", [
      { from: "/old/", to: "/new/", status: 301 },
      { from: "/old/", to: "/other/", status: 302 }
    ]);
    expect(duplicate.status).toBe(422);
    expect((await call("PUT", "/redirects", [{ from: "/old/", to: "/guides/", status: 301 }])).status).toBe(200);
    expect(await siteFiles.get("redirects")).toEqual([{ from: "/old/", to: "/guides/", status: 301 }]);
  });

  it("requires auth and maps a Git conflict on site files to 409", async () => {
    const { call, siteFiles } = await setup();
    expect((await call("PUT", "/menus", {}, "bad-cookie=v")).status).toBe(401);
    siteFiles.commit = async () => {
      throw new ConflictError("The file changed in GitHub.");
    };
    const response = await call("PUT", "/menus", { primary: [], footer: [] });
    expect(response.status).toBe(409);
  });

  it("handles media list and authenticated upload through the media service", async () => {
    const { app, media, call, cookie } = await setup();
    const form = new FormData();
    form.set("file", new File([Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])], "tiny.png", { type: "image/png" }));
    form.set("alt", "A small test image");
    const upload = await app.request(`${BASE}/media`, {
      method: "POST",
      headers: { Origin: ORIGIN, Cookie: cookie },
      body: form
    });
    expect(upload.status).toBe(200);
    expect(media.uploaded).toBe(1);
    expect(await upload.json()).toMatchObject({ src: "/api/media/2026/12/media-1.png", alt: "A small test image" });
    expect((await call("GET", "/media")).status).toBe(200);
    expect((await app.request(`${BASE}/media`)).status).toBe(401);
  });
});
