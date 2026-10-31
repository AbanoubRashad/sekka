import { expect, test, type Page } from "@playwright/test";
import { en, signInAsDemo, str } from "./helpers";

/**
 * The restaurant adds a group of extras to a dish, a visitor sees it on the restaurant page,
 * then the restaurant removes it again. Writes to the configured project and leaves it as it was.
 */
const DISH = "Rice Pudding";
const e = (key: string) => str(en, `partner.editor.${key}`);

async function openOptions(partner: Page) {
  await partner.getByRole("button", { name: e("editLabel").replace("{name}", DISH) }).click();
  await partner
    .getByRole("dialog")
    .getByRole("button", { name: e("editOptions") })
    .click();
  await expect(partner.getByRole("dialog").getByRole("heading")).toHaveText(
    e("optionsTitle").replace("{name}", DISH),
  );
}

async function save(partner: Page) {
  await partner
    .getByRole("dialog")
    .getByRole("button", { name: e("save") })
    .click();
  await expect(partner.getByRole("status").filter({ hasText: e("saved") })).toBeVisible();
}

test("a restaurant adds extras to a dish and customers see them", async ({ browser }) => {
  test.setTimeout(150_000);
  const partner = await (await browser.newContext()).newPage();
  const visitor = await (await browser.newContext()).newPage();

  await signInAsDemo(partner, "partner", "/en/partner");
  await partner.getByRole("tab", { name: str(en, "partner.tabs.menu") }).click();

  await openOptions(partner);
  const dialog = partner.getByRole("dialog");
  await expect(dialog.getByText(e("noOptions"))).toBeVisible();
  await dialog.getByRole("button", { name: e("addGroup") }).click();
  await dialog.getByLabel(e("groupNameAr")).fill("الإضافات");
  await dialog.getByLabel(e("groupNameEn")).fill("Toppings");
  await dialog.getByLabel(e("required")).uncheck();
  await dialog.getByLabel(e("maxPicks")).fill("2");
  await dialog.getByLabel(e("optionNameAr")).nth(0).fill("مكسرات");
  await dialog.getByLabel(e("optionNameEn")).nth(0).fill("Nuts");
  await dialog.getByLabel(e("extraPrice")).nth(0).fill("10");
  await dialog.getByLabel(e("optionNameAr")).nth(1).fill("آيس كريم");
  await dialog.getByLabel(e("optionNameEn")).nth(1).fill("Ice cream");
  await dialog.getByLabel(e("extraPrice")).nth(1).fill("15");
  await save(partner);

  try {
    // The restaurant page is cached and expired by the save, so a fresh visit shows the group.
    await visitor.goto("/en/r/koshary-beit-el-omda");
    await visitor.getByRole("button", { name: new RegExp(`^${DISH}`) }).click();
    const item = visitor.getByRole("dialog");
    await expect(item.getByText("Toppings")).toBeVisible();
    // up to two picks: the options are checkboxes
    await expect(item.getByRole("checkbox", { name: /Nuts/ })).toBeVisible();
    await expect(item.getByRole("checkbox", { name: /Ice cream/ })).toBeVisible();
  } finally {
    await openOptions(partner);
    await partner
      .getByRole("dialog")
      .getByRole("button", { name: e("removeGroup").replace("{name}", "Toppings") })
      .click();
    await save(partner);
  }

  await visitor.goto("/en/r/koshary-beit-el-omda");
  await visitor.getByRole("button", { name: new RegExp(`^${DISH}`) }).click();
  const item = visitor.getByRole("dialog");
  await expect(item.getByRole("heading", { name: DISH })).toBeVisible();
  await expect(item.getByText("Toppings")).toHaveCount(0);
  await expect(item.getByRole("checkbox")).toHaveCount(0);

  await partner.context().close();
  await visitor.context().close();
});
