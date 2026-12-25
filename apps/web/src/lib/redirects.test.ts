import { describe, expect, it } from "vitest";
import { renderRedirects } from "./redirects.mjs";

describe("static redirect rendering", () => {
  it("renders validated Cloudflare redirect lines", () => {
    const rendered = renderRedirects([{ from: "/old-guide/", to: "/guides/", status: 301 }]);
    expect(rendered).toContain("/old-guide/ /guides/ 301");
    expect(rendered.endsWith("\n")).toBe(true);
  });

  it("rejects unsafe redirects", () => {
    expect(() => renderRedirects([{ from: "/old/", to: "javascript:alert(1)", status: 301 }])).toThrow();
    expect(() =>
      renderRedirects([
        { from: "/old/", to: "/a/", status: 301 },
        { from: "/old/", to: "/b/", status: 301 }
      ])
    ).toThrow();
  });
});
