import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { signInAsDemo } from "./helpers";

/** Zero serious or critical axe violations (WCAG 2.1 A/AA) on the main pages, in RTL and LTR. */
const PUBLIC = [
  "/ar",
  "/en",
  "/ar/area/october",
  "/en/cuisine/koshary",
  "/ar/r/koshary-beit-el-omda",
  "/ar/demo",
  "/en/sign-in",
];

async function audit(page: import("@playwright/test").Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    // Map tiles are third-party images inside an application region.
    .exclude(".leaflet-container")
    .analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  const report = serious.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.nodes
        .map((n) => n.target.join(" "))
        .slice(0, 3)
        .join(" | ")}`,
  );
  expect(report, report.join("\n")).toEqual([]);
}

for (const path of PUBLIC) {
  test(`axe: ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await audit(page);
  });
}

test("axe: partner dashboard", async ({ page }) => {
  await signInAsDemo(page, "partner", "/en/partner");
  await page.waitForLoadState("networkidle");
  await audit(page);
});
