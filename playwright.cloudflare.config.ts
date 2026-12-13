import { defineConfig, devices } from "@playwright/test";

/**
 * Server sign-in (Better Auth on D1) and private files (R2) against the local Workers preview.
 *
 *   npm run preview > .wrangler/preview.log 2>&1 &     # http://localhost:8787, AUTH_EMAIL_DELIVERY=log
 *   CF_PREVIEW_LOG=.wrangler/preview.log npm run test:cf
 *
 * The tests read sign-in links from the preview's log, the same place a developer finds them.
 */
export default defineConfig({
  testDir: "./e2e-cloudflare",
  outputDir: ".qa/test-results-cloudflare",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:8787",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
