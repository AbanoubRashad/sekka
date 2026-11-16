// Several mobile Lighthouse runs of one page, with the median — single runs are too noisy to compare.
// Usage: CHROME_PATH=<chrome> node scripts/lighthouse-runs.mjs <url> [runs=3]
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

const [url, runsArg] = process.argv.slice(2);
if (!url) throw new Error("usage: node scripts/lighthouse-runs.mjs <url> [runs]");
const runs = Number(runsArg ?? 3);
const out = path.resolve("lighthouse");
mkdirSync(out, { recursive: true });

const rows = [];
for (let i = 1; i <= runs; i++) {
  const file = path.join(out, `run-${i}.json`);
  execFileSync(
    "npx",
    [
      "--yes",
      "lighthouse@12.8.2",
      url,
      "--quiet",
      "--output=json",
      `--output-path="${file}"`,
      "--only-categories=performance",
      '--chrome-flags="--headless=new --no-sandbox"',
    ],
    { stdio: "inherit", shell: true },
  );
  const r = JSON.parse(readFileSync(file, "utf8"));
  const ms = (k) => Math.round(r.audits[k]?.numericValue ?? 0);
  rows.push({
    run: i,
    performance: Math.round(r.categories.performance.score * 100),
    tbt: ms("total-blocking-time"),
    lcp: ms("largest-contentful-paint"),
    scriptKb: Math.round(
      (r.audits["resource-summary"]?.details?.items?.find((x) => x.resourceType === "script")?.transferSize ??
        0) / 1024,
    ),
    bootupMs: ms("bootup-time"),
    cpuIndex: Math.round(r.environment.benchmarkIndex),
  });
}
const median = (k) => [...rows].map((r) => r[k]).sort((a, b) => a - b)[Math.floor(rows.length / 2)];
console.table(rows);
console.log(
  `median: performance ${median("performance")}, TBT ${median("tbt")} ms, LCP ${median("lcp")} ms, script ${median("scriptKb")} KB`,
);
