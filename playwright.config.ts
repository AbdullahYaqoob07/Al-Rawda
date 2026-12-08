import { defineConfig, devices } from "@playwright/test";

/**
 * Runs against an already-running local server (production build via `npm start`).
 * BASE_URL defaults to http://localhost:3000.
 */
export default defineConfig({
  testDir: "./e2e",
  outputDir: ".qa/test-results",
  timeout: 60_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  workers: 4,
  reporter: [["list"]],
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
