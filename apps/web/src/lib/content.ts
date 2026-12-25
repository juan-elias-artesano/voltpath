import type { ArticleFrontmatter, TopicSlug } from "@voltpath/content-model";

export interface ArticleLike {
  id: string;
  data: ArticleFrontmatter;
  body?: string;
}

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC"
});

export function formatDate(date: string): string {
  return dateFormatter.format(new Date(`${date}T00:00:00.000Z`));
}

export function readingTime(body = ""): number {
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 220));
}

export function articleHref(id: string): string {
  return `/guides/${id}/`;
}

export function getPublishedArticles<T extends { data: ArticleFrontmatter }>(entries: T[]): T[] {
  return entries
    .filter((entry) => !entry.data.draft)
    .toSorted((a, b) => {
      const byDate = b.data.publishedAt.localeCompare(a.data.publishedAt);
      return byDate || a.data.title.localeCompare(b.data.title);
    });
}

export function getArticlesByTopic<T extends { data: ArticleFrontmatter }>(
  entries: T[],
  topic: TopicSlug
): T[] {
  return getPublishedArticles(entries).filter((entry) => entry.data.topic === topic);
}

export function getRelatedArticles<T extends { id: string; data: ArticleFrontmatter }>(
  entries: T[],
  current: { id: string; data: Pick<ArticleFrontmatter, "topic" | "tags"> },
  limit = 3
): T[] {
  const currentTags = new Set(current.data.tags);
  return getPublishedArticles(entries)
    .filter((entry) => entry.id !== current.id)
    .map((entry) => {
      const sharedTags = entry.data.tags.filter((tag) => currentTags.has(tag)).length;
      return {
        entry,
        score: (entry.data.topic === current.data.topic ? 10 : 0) + sharedTags * 2
      };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.entry.data.publishedAt.localeCompare(a.entry.data.publishedAt) ||
        a.entry.data.title.localeCompare(b.entry.data.title)
    )
    .slice(0, limit)
    .map(({ entry }) => entry);
}
