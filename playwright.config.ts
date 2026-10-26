import { defineConfig, devices } from "@playwright/test";

/**
 * E2E against a running site. Locally: `pnpm dev` (or `pnpm build && pnpm start`)
 * then `pnpm e2e`; set E2E_BASE_URL if it isn't on :3000.
 * The cross-role test writes real orders to the configured Supabase project.
 */
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "e2e/report" }]],
  outputDir: "e2e/results",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } },
      testMatch: /smoke\.spec\.ts/,
    },
  ],
});
