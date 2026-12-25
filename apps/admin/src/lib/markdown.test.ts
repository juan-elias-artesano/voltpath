// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { renderMarkdownPreview } from "./markdown";

describe("admin Markdown preview sanitisation", () => {
  it("renders headings, tables and links for the editor preview", () => {
    const html = renderMarkdownPreview("# Heading\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n[Guide](/guides/)");
    expect(html).toContain("<h1");
    expect(html).toContain("<table>");
    expect(html).toContain('href="/guides/"');
  });

  it("strips scripts, iframes, event handlers and javascript URLs", () => {
    const html = renderMarkdownPreview(
      'Hello <script>alert(1)</script><iframe src="https://example.com"></iframe>\n\n' +
        '[bad](javascript:alert(1))\n\n' +
        '<img src="x" onerror="alert(1)">\n\n' +
        '<a href="https://example.com" onclick="alert(1)">external</a>'
    );
    expect(html).not.toMatch(/<script|<iframe/i);
    expect(html).not.toMatch(/onerror|onclick|javascript:/i);
    expect(html).toContain("external");
  });
});
