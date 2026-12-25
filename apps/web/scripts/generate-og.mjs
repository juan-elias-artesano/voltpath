import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const outputUrl = new URL("../public/og-default.png", import.meta.url);
await mkdir(new URL("../public/", import.meta.url), { recursive: true });

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="glow" cx="84%" cy="6%" r="86%">
      <stop offset="0" stop-color="#002dff" stop-opacity=".58"/>
      <stop offset=".48" stop-color="#002dff" stop-opacity=".1"/>
      <stop offset="1" stop-color="#002dff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="ember" cx="4%" cy="98%" r="60%">
      <stop offset="0" stop-color="#a57a3f" stop-opacity=".2"/>
      <stop offset="1" stop-color="#a57a3f" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#071c48"/>
      <stop offset=".52" stop-color="#041134"/>
      <stop offset="1" stop-color="#030c22"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#7b5a28"/>
      <stop offset=".34" stop-color="#d4b36d"/>
      <stop offset=".5" stop-color="#fff3cf"/>
      <stop offset=".64" stop-color="#c49b52"/>
      <stop offset="1" stop-color="#8a672f"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <rect width="1200" height="630" fill="url(#ember)"/>
  <g fill="none" stroke="#d4b36d" stroke-opacity=".2">
    <circle cx="1000" cy="350" r="320" stroke-width="1.5"/>
    <circle cx="1000" cy="350" r="245" stroke-width="1"/>
    <circle cx="1000" cy="350" r="178" stroke="#4e72ff" stroke-opacity=".3" stroke-width="1"/>
  </g>
  <circle cx="800" cy="127" r="4" fill="#d4b36d" opacity=".8"/>
  <circle cx="1226" cy="465" r="3" fill="#6f8bff" opacity=".8"/>
  <g fill="#f5f8ff">
    <text x="76" y="94" font-family="Georgia, 'Times New Roman', serif" font-size="38" font-weight="500" letter-spacing="-1">VoltPath</text>
  </g>
  <path d="M76 118h74" stroke="url(#gold)" stroke-width="1.5"/>
  <text x="74" y="248" fill="#f5f8ff" font-family="Georgia, 'Times New Roman', serif" font-size="99" letter-spacing="-4">Home energy,</text>
  <text x="74" y="354" fill="url(#gold)" font-family="Georgia, 'Times New Roman', serif" font-size="99" font-style="italic" letter-spacing="-4">considered.</text>
  <line x1="76" y1="441" x2="1124" y2="441" stroke="#f5f8ff" stroke-opacity=".16"/>
  <text x="76" y="489" fill="#f5f8ff" fill-opacity=".76" font-family="Arial, sans-serif" font-size="25" letter-spacing=".2">Independent British guides and calculators</text>
  <text x="1124" y="489" text-anchor="end" fill="#d4b36d" font-family="Arial, sans-serif" font-size="17" font-weight="700" letter-spacing="2.4">SOLAR · STORAGE · BACKUP</text>
  <text x="76" y="577" fill="#f5f8ff" fill-opacity=".44" font-family="Arial, sans-serif" font-size="17" letter-spacing="1.8">VOLTPATH.CO.UK · PRE-LAUNCH EDITION</text>
</svg>
`;

await sharp(Buffer.from(svg)).png().toFile(fileURLToPath(outputUrl));
console.log(`Generated ${fileURLToPath(outputUrl)}`);
