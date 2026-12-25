import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const outputUrl = new URL("../public/og-default.png", import.meta.url);
await mkdir(new URL("../public/", import.meta.url), { recursive: true });

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="glow" cx="82%" cy="10%" r="80%">
      <stop offset="0" stop-color="#d7f36b" stop-opacity=".32"/>
      <stop offset=".55" stop-color="#d7f36b" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#144b3d"/>
      <stop offset="1" stop-color="#082a21"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <g fill="none" stroke="#fffdf6" stroke-opacity=".13">
    <circle cx="1000" cy="285" r="240" stroke-width="2"/>
    <circle cx="1000" cy="285" r="155" stroke-width="2"/>
    <path d="M1000 45v480M760 285h480" stroke-dasharray="5 12"/>
  </g>
  <g transform="translate(72 54)">
    <rect width="48" height="48" rx="12" fill="#082a21" stroke="#fffdf6" stroke-opacity=".24"/>
    <path d="M29 8 15 27h10l-2 14 15-21h-10l1-12Z" fill="#d7f36b"/>
    <text x="64" y="33" fill="#fffdf6" font-family="Arial, sans-serif" font-size="28" font-weight="700" letter-spacing="-0.5">VoltPath</text>
  </g>
  <text x="72" y="226" fill="#f3f0e6" font-family="Georgia, serif" font-size="86" letter-spacing="-3">Home energy</text>
  <text x="72" y="314" fill="#f3f0e6" font-family="Georgia, serif" font-size="86" letter-spacing="-3">decisions that</text>
  <text x="72" y="404" fill="#d7f36b" font-family="Georgia, serif" font-size="86" font-style="italic" letter-spacing="-3">add up.</text>
  <line x1="72" y1="459" x2="1128" y2="459" stroke="#fffdf6" stroke-opacity=".2"/>
  <text x="72" y="510" fill="#fffdf6" fill-opacity=".68" font-family="Arial, sans-serif" font-size="25">Independent, UK-first guides and calculators</text>
  <text x="1128" y="510" text-anchor="end" fill="#d7f36b" font-family="Arial, sans-serif" font-size="21" font-weight="700" letter-spacing="2">SOLAR · STORAGE · BACKUP</text>
  <text x="72" y="581" fill="#fffdf6" fill-opacity=".48" font-family="Arial, sans-serif" font-size="20">voltpath.co.uk · pre-launch edition</text>
</svg>
`;

await sharp(Buffer.from(svg)).png().toFile(fileURLToPath(outputUrl));
console.log(`Generated ${fileURLToPath(outputUrl)}`);
