export function normalizeBase(site: URL | string | undefined): URL {
  const base = new URL(site ? site.toString() : "http://localhost:4321");
  if (!base.pathname.endsWith("/")) base.pathname = `${base.pathname}/`;
  return base;
}

export function absoluteUrl(path: string, site: URL | string | undefined): string {
  return new URL(path, normalizeBase(site)).toString();
}

/**
 * Canonical page paths always have one leading slash and a trailing slash.
 * File requests (feed, image, sitemap) keep their final filename.
 */
export function canonicalPath(pathname: string): string {
  const collapsed = `/${pathname}`.replace(/\/{2,}/g, "/").replace(/\\/g, "/");
  if (/\.[a-z0-9]+$/i.test(collapsed)) return collapsed;
  return collapsed.endsWith("/") ? collapsed : `${collapsed}/`;
}

export function withBrand(title: string): string {
  return title.includes("VoltPath") ? title : `${title} | VoltPath`;
}
