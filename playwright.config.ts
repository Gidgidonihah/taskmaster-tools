import { defineConfig, devices } from "@playwright/test";

// Two servers, because who may create games is a setting of the server.
export const ADMIN_PASSWORD = "test admin password";
export const ADMIN_SERVER = "http://localhost:4173";
export const OPEN_SERVER = "http://localhost:4174";

// The tests run against the built app. Each server gets an empty database.
const server = (url: string, name: string, settings: string) => ({
  command: `rm -rf .test-data/${name} && DATA_DIR=.test-data/${name} BODY_SIZE_LIMIT=20M ORIGIN=${url} PORT=${new URL(url).port} ${settings} node build`,
  url: `${url}/health`,
  reuseExistingServer: false,
});

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  expect: {
    // Hiding the text cursor adds a style to the page, which the security header refuses.
    toHaveScreenshot: { caret: "initial", maxDiffPixelRatio: 0.01 },
  },
  use: {
    baseURL: ADMIN_SERVER,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    // WebKit is the engine of Safari on the iPad.
    { name: "webkit", use: devices["Desktop Safari"] },
  ],
  webServer: [
    server(ADMIN_SERVER, "admin", `ADMIN_PASSWORD="${ADMIN_PASSWORD}"`),
    server(OPEN_SERVER, "open", "GAME_TTL_HOURS=24"),
  ],
});
