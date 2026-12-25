import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError, apiFetch } from "./api";

afterEach(() => vi.unstubAllGlobals());

describe("admin API error handling", () => {
  it("extracts status, code, message and field errors from a JSON error response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          {
            error: {
              code: "validation_error",
              message: "Check the highlighted fields and try again.",
              fields: { title: "Too short", "seo.title": "Too long" }
            }
          },
          { status: 422 }
        )
      )
    );
    const error = await apiFetch("/api/publish", { method: "POST" }).then(
      () => null,
      (reason: unknown) => reason as ApiError
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 422,
      code: "validation_error",
      message: "Check the highlighted fields and try again.",
      fields: { title: "Too short", "seo.title": "Too long" }
    });
  });

  it("turns a non-JSON failure into a safe generic ApiError", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("bad gateway", { status: 502 })));
    const error = await apiFetch("/api/entries").then(
      () => null,
      (reason: unknown) => reason as ApiError
    );
    expect(error).toMatchObject({ status: 502, code: "http_error" });
    expect(error?.message).not.toContain("bad gateway secret");
  });
});
