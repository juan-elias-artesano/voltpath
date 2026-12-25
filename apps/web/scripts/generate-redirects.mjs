import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { renderRedirects } from "../src/lib/redirects.mjs";

const dataUrl = new URL("../src/data/redirects.json", import.meta.url);
const outputUrl = new URL("../public/_redirects", import.meta.url);
const raw = JSON.parse(await readFile(dataUrl, "utf8"));
const output = renderRedirects(raw);

await writeFile(outputUrl, output, "utf8");
console.log(`Generated ${fileURLToPath(outputUrl)}`);
