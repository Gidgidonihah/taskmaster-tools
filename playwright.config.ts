import { defineConfig, devices } from "@playwright/test";

const PORT = 4173;

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    // WebKit is the engine of Safari on the iPad.
    { name: "webkit", use: devices["Desktop Safari"] },
  ],
  // The tests run against the built app, with a database of their own.
  webServer: {
    command: `rm -rf .test-data && DATA_DIR=.test-data PORT=${PORT} node build`,
    port: PORT,
    reuseExistingServer: false,
  },
});
