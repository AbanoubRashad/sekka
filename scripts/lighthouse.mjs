// Lighthouse scores for the key pages, mobile and desktop.
// Usage: pnpm build && pnpm start --port 3002, then
//   CHROME_PATH=<chrome> node scripts/lighthouse.mjs [baseUrl]
// Needs `npx lighthouse` (downloaded on first run). Reports go to lighthouse/ (git-ignored).
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

const base = process.argv[2] ?? "http://localhost:3002";
const pages = ["/ar", "/ar/area/october", "/ar/r/koshary-beit-el-omda", "/en/r/corner-pizza", "/ar/demo"];
const out = path.resolve("lighthouse");
mkdirSync(out, { recursive: true });

const rows = [];
for (const formFactor of ["mobile", "desktop"]) {
  for (const page of pages) {
    const file = path.join(out, `${formFactor}${page.replaceAll("/", "_")}.json`);
    const args = [
      "--yes",
      "lighthouse@12.8.2",
      base + page,
      "--quiet",
      "--output=json",
      // Quoted: the shell would split paths with spaces (e.g. "My Projects").
      `--output-path="${file}"`,
      "--only-categories=performance,accessibility,best-practices,seo",
      '--chrome-flags="--headless=new --no-sandbox"',
      ...(formFactor === "desktop" ? ["--preset=desktop"] : []),
    ];
    execFileSync("npx", args, { stdio: "inherit", shell: true });
    const report = JSON.parse(readFileSync(file, "utf8"));
    const c = report.categories;
    const score = (k) => Math.round((c[k]?.score ?? 0) * 100);
    rows.push({
      formFactor,
      page,
      performance: score("performance"),
      accessibility: score("accessibility"),
      bestPractices: score("best-practices"),
      seo: score("seo"),
      lcp: report.audits["largest-contentful-paint"]?.displayValue,
      cls: report.audits["cumulative-layout-shift"]?.displayValue,
    });
  }
}
console.table(rows);
