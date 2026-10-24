// Downloads the generated sample photos listed in scripts/sample-photos.json
// and saves them as optimized WebP files in public/sample/.
// Usage: pnpm sample:photos   (skips files that already exist; pass --force to redo)
import { readFile, mkdir, access, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const force = process.argv.includes("--force");
const manifest = JSON.parse(await readFile(path.join(root, "scripts/sample-photos.json"), "utf8"));

let saved = 0;
for (const [group, entries] of Object.entries(manifest)) {
  const dir = path.join(root, "public/sample", group);
  await mkdir(dir, { recursive: true });
  for (const [slug, url] of Object.entries(entries)) {
    const out = path.join(dir, `${slug}.webp`);
    if (!force) {
      try {
        await access(out);
        continue;
      } catch {}
    }
    const res = await fetch(url);
    if (!res.ok) {
      console.error(`✗ ${group}/${slug}: HTTP ${res.status}`);
      continue;
    }
    const input = Buffer.from(await res.arrayBuffer());
    const webp = await sharp(input)
      .resize({ width: 960, withoutEnlargement: true })
      .webp({ quality: 78 })
      .toBuffer();
    await writeFile(out, webp);
    saved++;
    console.log(`✓ ${group}/${slug}.webp (${Math.round(webp.length / 1024)} KB)`);
  }
}
console.log(`Done. ${saved} new file(s).`);
