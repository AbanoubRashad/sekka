// Renders public/courier/icon.svg to the PNG sizes the courier web app manifest needs.
// Usage: node scripts/gen-courier-icons.mjs
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const dir = new URL("../public/courier/", import.meta.url);
const svg = await readFile(new URL("icon.svg", dir));

for (const size of [192, 512, 180]) {
  const name = size === 180 ? "apple-touch-icon.png" : `icon-${size}.png`;
  await sharp(svg, { density: 300 })
    .resize(size, size)
    .png()
    .toFile(fileURLToPath(new URL(name, dir)));
  console.log(`public/courier/${name}`);
}
