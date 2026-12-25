import { describe, expect, it } from "vitest";

import { absoluteUrl, canonicalPath, withBrand } from "./url";

describe("URL helpers", () => {
  it("normalises canonical paths", () => {
    expect(canonicalPath("//solar//")).toBe("/solar/");
    expect(canonicalPath("/guides/foo")).toBe("/guides/foo/");
    expect(canonicalPath("/rss.xml")).toBe("/rss.xml");
  });

  it("builds absolute URLs without dropping the site base path", () => {
    expect(absoluteUrl("/tools/", new URL("https://voltpath.co.uk"))).toBe("https://voltpath.co.uk/tools/");
    expect(absoluteUrl("/tools/", "http://localhost:4321")).toBe("http://localhost:4321/tools/");
  });

  it("adds the brand once", () => {
    expect(withBrand("Tools")).toBe("Tools | VoltPath");
    expect(withBrand("VoltPath home energy")).toBe("VoltPath home energy");
  });
});
