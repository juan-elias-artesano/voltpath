import { describe, expect, it } from "vitest";
import { articleFrontmatterSchema, type ArticleFrontmatter } from "@voltpath/content-model";

import {
  articleHref,
  formatDate,
  getArticlesByTopic,
  getPublishedArticles,
  getRelatedArticles,
  readingTime
} from "./content";

function article(
  id: string,
  overrides: Partial<ArticleFrontmatter> & { topic: ArticleFrontmatter["topic"] }
) {
  const data = articleFrontmatterSchema.parse({
    title: `Guide ${id}`,
    description:
      "A carefully explained guide with enough description length to satisfy the content contract.",
    publishedAt: "2026-12-20",
    ...overrides
  });
  return { id, data, body: "A short body for this test entry." };
}

describe("published article selectors", () => {
  const entries = [
    article("battery-guide", { topic: "battery-storage", publishedAt: "2026-12-20" }),
    article("draft-guide", { topic: "battery-storage", publishedAt: "2026-12-25", draft: true }),
    article("solar-guide", { topic: "solar", publishedAt: "2026-12-23", tags: ["payback"] }),
    article("backup-guide", { topic: "backup-power", publishedAt: "2026-12-18", tags: ["payback"] })
  ];

  it("excludes drafts and sorts newest first", () => {
    expect(getPublishedArticles(entries).map((entry) => entry.id)).toEqual([
      "solar-guide",
      "battery-guide",
      "backup-guide"
    ]);
  });

  it("filters by topic", () => {
    expect(getArticlesByTopic(entries, "battery-storage").map((entry) => entry.id)).toEqual(["battery-guide"]);
    expect(getArticlesByTopic(entries, "solar").map((entry) => entry.id)).toEqual(["solar-guide"]);
  });

  it("prefers same-topic related guides and never returns the current entry", () => {
    const current = entries[0]!;
    const related = getRelatedArticles(entries, current, 2);
    expect(related.map((entry) => entry.id)).toEqual(["solar-guide", "backup-guide"]);
    expect(related.every((entry) => entry.id !== current.id)).toBe(true);
  });

  it("builds guide URLs from ids", () => {
    expect(articleHref("is-a-home-battery-worth-it-uk")).toBe("/guides/is-a-home-battery-worth-it-uk/");
  });
});

describe("reading and date helpers", () => {
  it("returns at least one minute and rounds up by 220 words", () => {
    expect(readingTime("")).toBe(1);
    expect(readingTime("word ".repeat(220))).toBe(1);
    expect(readingTime("word ".repeat(221))).toBe(2);
  });

  it("formats date-only strings in UTC UK style", () => {
    expect(formatDate("2026-12-25")).toBe("25 December 2026");
    expect(formatDate("2026-01-02")).toBe("2 January 2026");
  });
});
