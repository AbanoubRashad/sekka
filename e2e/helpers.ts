import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, type Page } from "@playwright/test";

type Messages = Record<string, Record<string, unknown>>;
const load = (locale: "ar" | "en") =>
  JSON.parse(
    readFileSync(path.join(__dirname, "..", "src", "i18n", "messages", `${locale}.json`), "utf8"),
  ) as Messages;

/** The real UI strings, so tests break when copy changes on purpose, not silently. */
export const en = load("en");
export const ar = load("ar");

export const str = (messages: Messages, key: string): string => {
  const value = key
    .split(".")
    .reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], messages);
  if (typeof value !== "string") throw new Error(`Missing message ${key}`);
  return value;
};

/** One-tap sign-in with a seeded demo account from the sign-in page. */
export async function signInAsDemo(
  page: Page,
  role: "customer" | "partner" | "courier" | "admin",
  next: string,
) {
  const label = {
    customer: str(en, "auth.demoCustomer"),
    partner: str(en, "auth.demoPartner"),
    courier: str(en, "auth.demoCourier"),
    admin: str(en, "auth.demoAdmin"),
  }[role];
  await page.goto(`/en/sign-in?next=${encodeURIComponent(next)}`);
  await page.getByRole("button", { name: label }).click();
  await page.waitForURL((url) => !url.pathname.endsWith("/sign-in"), { timeout: 30_000 });
}

/** No element makes the page scroll sideways. */
export async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, "page scrolls horizontally").toBeLessThanOrEqual(1);
}
