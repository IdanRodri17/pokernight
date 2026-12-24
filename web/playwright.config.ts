import { defineConfig, devices } from "@playwright/test";

// Browser tests against an already-running stack (see README, "Tests").
//   E2E_BASE_URL   where the web app is served (default http://localhost:3000)
//   E2E_API_URL    where the API is served (default http://localhost:8000)
//   E2E_SMTP_PORT  where the API sends its emails; without it, no test waits for one
//   E2E_CHANNEL    use an installed browser, e.g. "msedge" or "chrome"
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: true, // every test signs up its own players
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    channel: process.env.E2E_CHANNEL,
    ignoreHTTPSErrors: true, // a local gateway signs its own certificate
    actionTimeout: 10_000, // a missing button should fail quickly, not after a minute
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  // The app is used on a phone at the table, so that is what we test.
  projects: [{ name: "phone", use: { ...devices["Pixel 7"] } }],
});
