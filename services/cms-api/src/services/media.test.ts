import { describe, expect, it } from "vitest";

import { detectImageType } from "./media";

describe("image signature checks", () => {
  it("accepts PNG, JPEG, WebP, GIF and AVIF signatures", () => {
    expect(detectImageType(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toEqual({ mime: "image/png", ext: "png" });
    expect(detectImageType(Uint8Array.from([0xff, 0xd8, 0xff, 0x00]))).toEqual({ mime: "image/jpeg", ext: "jpg" });
    expect(detectImageType(new TextEncoder().encode("GIF89a...."))).toEqual({ mime: "image/gif", ext: "gif" });
    const webp = new Uint8Array(16);
    webp.set(new TextEncoder().encode("RIFF"), 0);
    webp.set(new TextEncoder().encode("WEBP"), 8);
    expect(detectImageType(webp)).toEqual({ mime: "image/webp", ext: "webp" });
    const avif = new Uint8Array(32);
    avif.set(new TextEncoder().encode("ftyp"), 4);
    avif.set(new TextEncoder().encode("avif"), 8);
    expect(detectImageType(avif)).toEqual({ mime: "image/avif", ext: "avif" });
  });

  it("rejects text, HTML, SVG and short byte arrays", () => {
    expect(detectImageType(new TextEncoder().encode("<svg><script>alert(1)</script></svg>"))).toBeNull();
    expect(detectImageType(new TextEncoder().encode("plain text"))).toBeNull();
    expect(detectImageType(new Uint8Array())).toBeNull();
  });
});
