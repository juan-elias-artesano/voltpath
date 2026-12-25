import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  isValidSlug,
  parseEntry,
  TOPIC_SLUGS,
  type ArticleFrontmatter
} from "@voltpath/content-model";

const contentRoot = resolve(process.cwd(), "apps/web/src/content");

function readEntries(folder: "articles" | "pages", kind: "article" | "page") {
  return readdirSync(resolve(contentRoot, folder))
    .filter((file) => file.endsWith(".md"))
    .map((file) => {
      const id = file.replace(/\.md$/, "");
      return { id, ...parseEntry(kind, readFileSync(resolve(contentRoot, folder, file), "utf8")) };
    });
}

describe("committed editorial content", () => {
  const articles = readEntries("articles", "article");
  const pages = readEntries("pages", "page");

  it("has valid slugs and unique ids", () => {
    expect(articles.length).toBeGreaterThanOrEqual(6);
    expect(pages.length).toBeGreaterThanOrEqual(6);
    for (const entry of [...articles, ...pages]) expect(isValidSlug(entry.id)).toBe(true);
    expect(new Set(articles.map((entry) => entry.id)).size).toBe(articles.length);
    expect(new Set(pages.map((entry) => entry.id)).size).toBe(pages.length);
  });

  it("validates every article against the shared schema", () => {
    for (const entry of articles) {
      expect(entry.kind).toBe("article");
      expect(entry.body.length).toBeGreaterThan(500);
    }
  });

  it("covers every topic hub with at least one published guide", () => {
    const topics = new Set(
      articles
        .map((entry) => entry.frontmatter as ArticleFrontmatter)
        .filter((frontmatter) => !frontmatter.draft)
        .map((frontmatter) => frontmatter.topic)
    );
    for (const topic of TOPIC_SLUGS) expect(topics.has(topic)).toBe(true);
  });

  it("keeps trust pages in the expected pre-launch set", () => {
    expect(pages.map((entry) => entry.id).sort()).toEqual([
      "about",
      "affiliate-disclosure",
      "contact",
      "editorial-policy",
      "privacy",
      "terms"
    ]);
  });
});
