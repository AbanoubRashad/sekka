import { expect, test } from "@playwright/test";
import { en, signInAsDemo, str } from "./helpers";

/**
 * The admin suspends a courier, who then sees why instead of the online switch, and reinstates
 * them. Uses courier12, which the cross-role test never touches; leaves it approved.
 */
const m = (key: string) => str(en, `admin.manage.${key}`);

test("a suspended courier cannot go online until reinstated", async ({ browser }) => {
  test.setTimeout(150_000);
  const admin = await (await browser.newContext()).newPage();
  const courier = await (await browser.newContext()).newPage();

  await signInAsDemo(admin, "admin", "/en/admin");
  await admin.goto("/en/admin/manage");
  const section = admin.getByRole("region", { name: m("couriers") });

  await courier.goto("/en/sign-in?next=/en/courier");
  await courier.getByLabel(str(en, "auth.email")).fill("courier12@sekka.demo");
  await courier.getByLabel(str(en, "auth.password")).fill("sekka-demo-2026");
  await courier.getByRole("button", { name: str(en, "auth.submit"), exact: true }).click();
  await courier.waitForURL((url) => url.pathname === "/en/courier", { timeout: 30_000 });
  // courier12's plate in the seed (scripts/gen_seed.py)
  const row = section.getByRole("listitem").filter({ hasText: "112" });
  await expect(row).toHaveCount(1);

  await row.getByRole("button", { name: new RegExp(`^${m("suspend")}`) }).click();
  await expect(row.getByText(str(en, "admin.statuses.suspended"))).toBeVisible();

  try {
    await courier.reload();
    await expect(
      courier.getByRole("status").filter({ hasText: str(en, "courier.notApproved.suspended") }),
    ).toBeVisible();
    await expect(courier.getByRole("switch")).toHaveCount(0);
  } finally {
    await row.getByRole("button", { name: new RegExp(`^${m("reinstate")}`) }).click();
    await expect(row.getByText(str(en, "admin.statuses.approved"))).toBeVisible();
  }

  await courier.reload();
  await expect(courier.getByRole("switch")).toBeVisible();

  await admin.context().close();
  await courier.context().close();
});
