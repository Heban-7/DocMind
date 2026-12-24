import { defineConfig, devices } from "@playwright/test";

/**
 * Checks against a production build: accessibility (axe, WCAG 2.2 A and AA) of
 * the public pages at three widths and of the signed-in pages at two, in both
 * their themes and with a stand-in for the API, a screenshot of each for a
 * person to look at, and a page-weight budget.
 *
 *   npm run build && npm run test:e2e
 *
 * Locally, PW_CHANNEL=chrome (or msedge) uses an installed browser instead of
 * downloading Playwright's Chromium.
 */
const PORT = 3100;

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: "off",
    ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run start -- --port ${PORT}`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { NEXT_TELEMETRY_DISABLED: "1" },
  },
});
