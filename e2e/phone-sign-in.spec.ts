import { expect, test } from "@playwright/test";
import { en, str } from "./helpers";

/**
 * Phone sign-in with one of the local test numbers (`supabase/config.toml`,
 * `[auth.sms.test_otp]`): no SMS is sent and the code is always 123456.
 * Skipped when the form is off (`NEXT_PUBLIC_PHONE_OTP` unset), e.g. on the live demo.
 */
test("a customer signs in with a phone number and an SMS code", async ({ page }) => {
  await page.goto("/en/sign-in?next=/en/orders");
  const phone = page.getByLabel(str(en, "auth.phone"));
  test.skip((await phone.count()) === 0, "phone sign-in is switched off on this site");

  // a number that isn't an Egyptian mobile is refused before any code is sent
  await phone.fill("0223456789");
  await page.getByRole("button", { name: str(en, "auth.sendCode") }).click();
  await expect(page.getByText(str(en, "auth.errorPhone"))).toBeVisible();

  await phone.fill("010 0000 0101");
  await page.getByRole("button", { name: str(en, "auth.sendCode") }).click();
  await expect(page.getByRole("status").filter({ hasText: "010 0000 0101" })).toBeVisible();

  // a wrong code keeps the user on the code step
  const code = page.getByLabel(str(en, "auth.code"));
  await code.fill("000000");
  await page.getByRole("button", { name: str(en, "auth.verify") }).click();
  await expect(page.getByText(str(en, "auth.errorCode"))).toBeVisible();

  await code.fill("123456");
  await page.getByRole("button", { name: str(en, "auth.verify") }).click();
  await page.waitForURL(/\/en\/orders$/);
  await expect(page.getByRole("button", { name: str(en, "auth.signOut") })).toBeVisible();
});
