/**
 * Builds a link to the public site for the admin editor. The admin runs on its
 * own host, so a root-relative public path would otherwise point back at the CMS.
 */
export function publicPageUrl(base: string | undefined, path: string | null): string | null {
  if (!base || !path || !path.startsWith("/") || path.startsWith("//")) return null;
  try {
    const site = new URL(base);
    if (site.protocol !== "https:" && site.protocol !== "http:") return null;
    return new URL(path, site).toString();
  } catch {
    return null;
  }
}
