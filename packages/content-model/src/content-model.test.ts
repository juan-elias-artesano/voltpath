import { describe, expect, it } from "vitest";

import {
  articleFrontmatterSchema,
  menuConfigSchema,
  pageFrontmatterSchema,
  parseEntry,
  redirectsSchema,
  serializeEntry
} from "./index";

const validArticle = {
  title: "How to size a home battery",
  description:
    "A practical guide to the capacity, power, efficiency and reserve inputs that shape a sensible home battery size.",
  publishedAt: "2026-12-25",
  topic: "battery-storage"
};

describe("article frontmatter", () => {
  it("applies documented defaults", () => {
    const parsed = articleFrontmatterSchema.parse(validArticle);
    expect(parsed.author).toBe("voltpath-editorial");
    expect(parsed.featured).toBe(false);
    expect(parsed.tags).toEqual([]);
    expect(parsed.draft).toBe(false);
  });

  it("rejects missing, too-short and too-long titles", () => {
    expect(articleFrontmatterSchema.safeParse({ ...validArticle, title: undefined }).success).toBe(false);
    expect(articleFrontmatterSchema.safeParse({ ...validArticle, title: "Hi" }).success).toBe(false);
    expect(articleFrontmatterSchema.safeParse({ ...validArticle, title: "x".repeat(101) }).success).toBe(false);
  });

  it("rejects a 181-character description", () => {
    expect(
      articleFrontmatterSchema.safeParse({ ...validArticle, description: "x".repeat(181) }).success
    ).toBe(false);
    expect(
      articleFrontmatterSchema.safeParse({ ...validArticle, description: "x".repeat(180) }).success
    ).toBe(true);
  });

  it("rejects an unknown topic and unknown keys", () => {
    expect(articleFrontmatterSchema.safeParse({ ...validArticle, topic: "wind" }).success).toBe(false);
    expect(articleFrontmatterSchema.safeParse({ ...validArticle, summary: "unexpected" }).success).toBe(false);
  });

  it("requires non-empty alt text whenever an image is supplied", () => {
    expect(
      articleFrontmatterSchema.safeParse({
        ...validArticle,
        image: { src: "https://media.voltpath.co.uk/a.webp" }
      }).success
    ).toBe(false);
    expect(
      articleFrontmatterSchema.safeParse({
        ...validArticle,
        image: { src: "https://media.voltpath.co.uk/a.webp", alt: "A home battery in a garage" }
      }).success
    ).toBe(true);
    expect(
      articleFrontmatterSchema.safeParse({
        ...validArticle,
        image: { src: "javascript:alert(1)", alt: "Invalid source" }
      }).success
    ).toBe(false);
  });

  it("rejects updatedAt before publishedAt", () => {
    expect(
      articleFrontmatterSchema.safeParse({
        ...validArticle,
        updatedAt: "2026-12-24"
      }).success
    ).toBe(false);
    expect(
      articleFrontmatterSchema.safeParse({
        ...validArticle,
        updatedAt: "2026-12-25"
      }).success
    ).toBe(true);
  });

  it("rejects impossible calendar dates", () => {
    expect(articleFrontmatterSchema.safeParse({ ...validArticle, publishedAt: "2026-02-30" }).success).toBe(false);
    expect(articleFrontmatterSchema.safeParse({ ...validArticle, publishedAt: "2026-13-01" }).success).toBe(false);
    expect(articleFrontmatterSchema.safeParse({ ...validArticle, publishedAt: "2026-12-25" }).success).toBe(true);
  });

  it("accepts a YAML Date value and normalises it to a date-only string", () => {
    const parsed = articleFrontmatterSchema.parse({
      ...validArticle,
      publishedAt: new Date("2026-12-25T00:00:00.000Z")
    });
    expect(parsed.publishedAt).toBe("2026-12-25");
  });
});

describe("page frontmatter and site files", () => {
  it("validates page fields and unknown keys", () => {
    const page = {
      title: "About VoltPath",
      description:
        "Who publishes VoltPath, what the project covers, and how we handle evidence, corrections and commercial relationships."
    };
    expect(pageFrontmatterSchema.safeParse(page).success).toBe(true);
    expect(pageFrontmatterSchema.safeParse({ ...page, topic: "solar" }).success).toBe(false);
  });

  it("rejects a menu item label over 40 characters and unsafe hrefs", () => {
    expect(
      menuConfigSchema.safeParse({
        primary: [{ label: "x".repeat(41), href: "/" }],
        footer: []
      }).success
    ).toBe(false);
    expect(
      menuConfigSchema.safeParse({
        primary: [{ label: "Bad", href: "javascript:alert(1)" }],
        footer: []
      }).success
    ).toBe(false);
    expect(
      menuConfigSchema.safeParse({
        primary: [{ label: "Tools", href: "/tools/" }],
        footer: [{ label: "About", href: "/about/" }]
      }).success
    ).toBe(true);
  });

  it("rejects duplicate redirects and unsafe targets", () => {
    expect(
      redirectsSchema.safeParse([
        { from: "/old/", to: "/new/", status: 301 },
        { from: "/old/", to: "/other/", status: 302 }
      ]).success
    ).toBe(false);
    expect(
      redirectsSchema.safeParse([{ from: "/old/", to: "javascript:alert(1)", status: 301 }]).success
    ).toBe(false);
    expect(
      redirectsSchema.safeParse([{ from: "/old/", to: "https://example.com/new", status: 308 }]).success
    ).toBe(true);
  });
});

describe("entry serialization", () => {
  it("round-trips frontmatter defaults and a trimmed body", () => {
    const markdown = serializeEntry("article", validArticle, "\r\nBody paragraph.\r\n\r\n");
    expect(markdown.endsWith("\n")).toBe(true);
    expect(markdown).not.toContain("\r");
    const parsed = parseEntry("article", markdown);
    expect(parsed.frontmatter.title).toBe(validArticle.title);
    expect(parsed.frontmatter.author).toBe("voltpath-editorial");
    expect(parsed.body).toBe("Body paragraph.");
    expect(parsed.markdown).toBe(markdown);
  });

  it("serializes a page without article-only fields", () => {
    const page = {
      title: "Privacy",
      description: "How VoltPath handles information at launch, including the fact that no analytics or accounts are active."
    };
    const parsed = parseEntry("page", serializeEntry("page", page, "Page body"));
    expect(parsed.kind).toBe("page");
    expect("topic" in parsed.frontmatter).toBe(false);
  });

  it("rejects unsafe markdown bodies and malformed frontmatter", () => {
    expect(() => serializeEntry("article", validArticle, "<script>alert(1)</script>")).toThrow();
    expect(() => parseEntry("article", "no frontmatter here")).toThrow();
    expect(() => parseEntry("article", "---\ntitle: [broken\n---\nBody")).toThrow();
  });
});
