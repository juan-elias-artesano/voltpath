import { parse as parseYaml, stringify as stringifyYaml } from "yaml";

import { assertSafeMarkdown, normalizeMarkdown } from "./markdown";
import {
  articleFrontmatterSchema,
  pageFrontmatterSchema,
  type ArticleFrontmatter,
  type PageFrontmatter
} from "./schemas";

export type EntryKind = "article" | "page";

export interface ParsedEntry<K extends EntryKind = EntryKind> {
  kind: K;
  frontmatter: K extends "article" ? ArticleFrontmatter : PageFrontmatter;
  body: string;
  markdown: string;
}

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/;

function orderArticle(value: ArticleFrontmatter): Record<string, unknown> {
  return {
    title: value.title,
    description: value.description,
    publishedAt: value.publishedAt,
    ...(value.updatedAt ? { updatedAt: value.updatedAt } : {}),
    author: value.author,
    topic: value.topic,
    tags: value.tags,
    featured: value.featured,
    ...(value.image ? { image: { src: value.image.src, alt: value.image.alt } } : {}),
    ...(value.seo ? { seo: value.seo } : {}),
    draft: value.draft
  };
}

function orderPage(value: PageFrontmatter): Record<string, unknown> {
  return {
    title: value.title,
    description: value.description,
    ...(value.updatedAt ? { updatedAt: value.updatedAt } : {}),
    ...(value.seo ? { seo: value.seo } : {})
  };
}

export function serializeEntry(
  kind: "article",
  frontmatter: unknown,
  body: string
): string;
export function serializeEntry(kind: "page", frontmatter: unknown, body: string): string;
export function serializeEntry(kind: EntryKind, frontmatter: unknown, body: string): string {
  const normalizedBody = normalizeMarkdown(body);
  assertSafeMarkdown(normalizedBody);

  let ordered: Record<string, unknown>;
  if (kind === "article") {
    ordered = orderArticle(articleFrontmatterSchema.parse(frontmatter));
  } else if (kind === "page") {
    ordered = orderPage(pageFrontmatterSchema.parse(frontmatter));
  } else {
    throw new Error(`Unknown entry kind: ${String(kind)}`);
  }

  const yaml = stringifyYaml(ordered, { lineWidth: 0 }).replace(/\r\n?/g, "\n").trimEnd();
  return `---\n${yaml}\n---\n${normalizedBody ? `${normalizedBody}\n` : ""}`;
}

export function parseEntry(kind: "article", markdown: string): ParsedEntry<"article">;
export function parseEntry(kind: "page", markdown: string): ParsedEntry<"page">;
export function parseEntry(kind: EntryKind, markdown: string): ParsedEntry;
export function parseEntry(kind: EntryKind, markdown: string): ParsedEntry {
  const normalized = markdown.replace(/\r\n?/g, "\n");
  const match = FRONTMATTER.exec(normalized);
  if (!match) throw new Error("Entry must start with YAML frontmatter delimited by ---");
  const rawFrontmatter = match[1] ?? "";
  const rawBody = match[2] ?? "";

  let raw: unknown;
  try {
    raw = parseYaml(rawFrontmatter);
  } catch (error) {
    throw new Error(`Could not parse frontmatter YAML: ${(error as Error).message}`);
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Frontmatter must be a YAML mapping");
  }

  const body = normalizeMarkdown(rawBody);
  assertSafeMarkdown(body);

  if (kind === "article") {
    const frontmatter = articleFrontmatterSchema.parse(raw);
    return {
      kind,
      frontmatter,
      body,
      markdown: serializeEntry("article", frontmatter, body)
    } as ParsedEntry<"article">;
  }
  if (kind === "page") {
    const frontmatter = pageFrontmatterSchema.parse(raw);
    return {
      kind,
      frontmatter,
      body,
      markdown: serializeEntry("page", frontmatter, body)
    } as ParsedEntry<"page">;
  }
  throw new Error(`Unknown entry kind: ${String(kind)}`);
}
