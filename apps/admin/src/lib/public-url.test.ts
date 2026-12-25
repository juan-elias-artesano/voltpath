import { describe, expect, it } from "vitest";

import { publicPageUrl } from "./public-url";

describe("public page URL for the admin editor", () => {
  it("uses the configured public site instead of the admin host", () => {
    expect(publicPageUrl("https://voltpath.co.uk", "/guides/a-guide/")).toBe(
      "https://voltpath.co.uk/guides/a-guide/"
    );
    expect(publicPageUrl("https://voltpath.co.uk/", "/about/")).toBe("https://voltpath.co.uk/about/");
  });

  it("does not offer a broken link when the public site is not configured", () => {
    expect(publicPageUrl(undefined, "/guides/a-guide/")).toBeNull();
    expect(publicPageUrl("", "/guides/a-guide/")).toBeNull();
    expect(publicPageUrl("not a url", "/guides/a-guide/")).toBeNull();
    expect(publicPageUrl("javascript:alert(1)", "/about/")).toBeNull();
  });
});
