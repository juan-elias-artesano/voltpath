import { describe, expect, it } from "vitest";

import astroConfig from "../../astro.config.mjs";

interface Renderer {
  render(content: string): Promise<{ code: string }>;
}

interface Processor {
  createRenderer(shared: Record<string, unknown>): Promise<Renderer>;
}

describe("Astro Markdown rendering pipeline", () => {
  it("keeps normal Markdown but strips raw HTML, event handlers and javascript URLs", async () => {
    const processor = astroConfig.markdown?.processor as Processor | undefined;
    expect(processor, "astro.config.mjs must configure the shared processor").toBeTruthy();
    const renderer = await processor!.createRenderer({});
    const result = await renderer.render(
      [
        "## Safe heading",
        "",
        "<script>alert('xss')</script>",
        "",
        '<img src="x" onerror="alert(1)">',
        "",
        '<svg onload="alert(1)"></svg>',
        "",
        '[server-rendered bad link](javascript:alert(1))',
        "",
        '<a href="javascript:alert(1)" onclick="alert(1)">raw bad link</a>',
        "",
        "[safe link](https://example.com)"
      ].join("\n")
    );
    expect(result.code).toContain("Safe heading");
    expect(result.code).toContain("safe link");
    expect(result.code).not.toMatch(/<script|onerror|onload|onclick|javascript:/i);
  });
});
