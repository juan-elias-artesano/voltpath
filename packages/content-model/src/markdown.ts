const CONTROL_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const ACTIVE_EMBED = /<\s*\/?\s*(?:script|iframe)\b/i;

/**
 * Editor content is Markdown, not an executable document. Raw HTML is also
 * sanitised when displayed; this early guard prevents obviously active embeds
 * from being saved at all.
 */
export function assertSafeMarkdown(body: string): void {
  if (CONTROL_CHARACTERS.test(body)) {
    throw new Error("Markdown contains disallowed control characters");
  }
  if (ACTIVE_EMBED.test(body)) {
    throw new Error("Scripts and iframes are not allowed in editor content");
  }
}

export function normalizeMarkdown(body: string): string {
  return body.replace(/\r\n?/g, "\n").trim();
}
