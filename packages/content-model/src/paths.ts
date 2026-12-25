export const CONTENT_PATHS = {
  articleDirectory: "apps/web/src/content/articles",
  pageDirectory: "apps/web/src/content/pages",
  menus: "apps/web/src/data/menus.json",
  redirects: "apps/web/src/data/redirects.json"
} as const;

export function contentFilePath(kind: "article" | "page", slug: string): string {
  const directory = kind === "article" ? CONTENT_PATHS.articleDirectory : CONTENT_PATHS.pageDirectory;
  return `${directory}/${slug}.md`;
}
