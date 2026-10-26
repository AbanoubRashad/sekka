import { expect, test } from "@playwright/test";
import { en, signInAsDemo, str } from "./helpers";

/**
 * The whole product in one run: a customer orders, the restaurant accepts and
 * prepares it, a courier claims, picks up and delivers it with the customer's
 * code — three separate browser sessions talking through Supabase Realtime.
 * Writes a real order to the configured project.
 */
test("customer → restaurant → courier → delivered", async ({ browser }) => {
  test.setTimeout(180_000);
  const customer = await (await browser.newContext()).newPage();
  const partner = await (await browser.newContext()).newPage();
  const courier = await (await browser.newContext()).newPage();

  // Customer: fresh cart, one koshary, cash order from the saved home address.
  await signInAsDemo(customer, "customer", "/en/r/koshary-beit-el-omda");
  await customer.evaluate(() => localStorage.removeItem("sekka-cart-v1"));
  await customer.reload();
  await customer
    .getByRole("button", { name: str(en, "restaurant.add").replace("{name}", "Koshary with Liver") })
    .click();
  await customer.goto("/en/checkout");
  const place = customer.getByRole("button", { name: new RegExp(str(en, "checkout.place")) });
  await expect(place).toBeEnabled();
  await place.click();
  await customer.waitForURL(/\/en\/orders\/[0-9a-f-]{36}/, { timeout: 30_000 });
  const orderId = customer.url().match(/orders\/([0-9a-f-]{36})/)![1];
  const code = (
    await customer
      .locator("section", { has: customer.getByRole("heading", { name: str(en, "orders.deliveryCode") }) })
      .locator("p.font-mono")
      .innerText()
  ).trim();
  expect(code).toMatch(/^\d{4}$/);

  // Restaurant: the order arrives on the open board without a reload.
  await signInAsDemo(partner, "partner", "/en/partner");
  const card = partner.locator(`article[data-order-id="${orderId}"]`);
  await expect(card).toBeVisible({ timeout: 20_000 });
  await card.getByRole("button", { name: str(en, "partner.minutes").replace("{n}", "15") }).click();
  await card.getByRole("button", { name: str(en, "partner.accept") }).click();
  await card.getByRole("button", { name: str(en, "partner.startPreparing") }).click();
  await card.getByRole("button", { name: str(en, "partner.markReady") }).click();
  await expect(card.getByText(str(en, "partner.waitingCourier"))).toBeVisible();

  // Courier: go online, claim it, pick it up, deliver with the code.
  await signInAsDemo(courier, "courier", "/en/courier");
  const online = courier.getByRole("switch");
  if ((await online.getAttribute("aria-checked")) === "false") await online.click();
  const offer = courier.locator(`li[data-order-id="${orderId}"]`);
  await expect(offer).toBeVisible({ timeout: 25_000 });
  await offer.getByRole("button", { name: str(en, "courier.claim") }).click();
  await courier.getByRole("button", { name: str(en, "courier.pickedUp") }).click();
  await courier.getByLabel(str(en, "courier.codeLabel")).fill("0000" === code ? "1111" : "0000");
  await courier.getByRole("button", { name: str(en, "courier.deliver") }).click();
  // (Next.js also renders a role="alert" route announcer, so match by text.)
  await expect(courier.getByRole("alert").filter({ hasText: str(en, "courier.codeWrong") })).toBeVisible();
  await courier.getByLabel(str(en, "courier.codeLabel")).fill(code);
  await courier.getByRole("button", { name: str(en, "courier.deliver") }).click();
  await expect(courier.getByRole("switch")).toBeVisible({ timeout: 20_000 });

  // Customer: the page shows the delivered state.
  await customer.reload();
  await expect(customer.getByRole("heading", { name: str(en, "orders.deliveredTitle") })).toBeVisible();
  await expect(partner.locator(`article[data-order-id="${orderId}"]`)).toHaveCount(0, { timeout: 20_000 });
});
