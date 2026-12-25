import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const css = readFileSync(fileURLToPath(new URL("../styles/global.css", import.meta.url)), "utf8");

function luminance(hex: string): number {
  const value = hex.replace("#", "");
  const channels = [0, 2, 4]
    .map((index) => Number.parseInt(value.slice(index, index + 2), 16) / 255)
    .map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

function contrast(first: string, second: string): number {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (lighter! + 0.05) / (darker! + 0.05);
}

function token(name: string): string {
  const match = css.match(new RegExp(`--${name}:\\s*([^;]+);`));
  if (!match?.[1]) throw new Error(`Missing CSS token --${name}`);
  return match[1];
}

function hexColours(value: string): string[] {
  return [...value.matchAll(/#[0-9a-fA-F]{6}/g)].map((match) => match[0].toLowerCase());
}

const porcelain = "#f5f8ff";

describe("Electric Porcelain colour contrast", () => {
  it("keeps every light-surface gold gradient stop at large-text contrast", () => {
    const stops = hexColours(token("gold-metal"));
    expect(stops.length).toBeGreaterThan(4);
    for (const stop of stops) {
      expect(contrast(stop, porcelain), `${stop} on porcelain`).toBeGreaterThanOrEqual(3);
    }
  });

  it("keeps the light-background wordmark gradient stop at large-text contrast", () => {
    const stops = hexColours(token("wordmark-metal"));
    expect(stops.length).toBeGreaterThan(4);
    for (const stop of stops) {
      expect(contrast(stop, porcelain), `${stop} on porcelain`).toBeGreaterThanOrEqual(3);
    }
  });

  it("keeps muted microcopy readable on the pale-blue washes", () => {
    const muted = token("ink-muted").trim();
    expect(muted).toMatch(/^#[0-9a-fA-F]{6}$/);
    for (const wash of ["#e4eeff", "#d9e7ff", "#c1d7ff"]) {
      expect(contrast(muted, wash), `${muted} on ${wash}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
