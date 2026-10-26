import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll } from "./helpers";

/** Key public pages load without script errors or sideways scrolling (runs at 1440 px and 390 px). */
const PAGES = [
  "/ar",
  "/en",
  "/ar/area/sheikh-zayed",
  "/en/area/october/feteer",
  "/ar/r/koshary-beit-el-omda",
  "/en/r/corner-pizza",
  "/ar/demo",
  "/ar/sign-in",
];

for (const path of PAGES) {
  test(`loads cleanly: ${path}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
  });
}

test("unknown area is not indexable", async ({ page }) => {
  await page.goto("/ar/area/alexandria");
  // Next.js adds its own noindex for not-found pages next to the layout's tag.
  await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
});
