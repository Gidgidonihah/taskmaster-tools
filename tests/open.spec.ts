import { OPEN_SERVER } from "../playwright.config.ts";
import { createGame, expect, scan, test, unique } from "./fixtures.ts";

// These run against the server that has no admin password, like a public demo.
test.use({ baseURL: OPEN_SERVER });

test("anyone creates a game with a password, and nobody else sees it", async ({
  page,
  browser,
}) => {
  await page.goto("/host");
  await expect(page.getByRole("heading", { name: "Sign in as the admin" })).toBeHidden();
  await expect(page.getByRole("table")).toBeHidden();
  await scan(page);

  const name = unique("Demo");
  const code = await createGame(page, name, "open sesame");
  await page.goto("/host");
  await expect(page.getByRole("row", { name })).toContainText(code);

  // Another visitor has no list, and needs the password to host the game.
  const device = await browser.newContext({ baseURL: OPEN_SERVER });
  const visitor = await device.newPage();
  await visitor.goto("/host");
  await expect(visitor.getByRole("table")).toBeHidden();
  await expect(visitor.getByText(name)).toBeHidden();
  await visitor.goto(`/host/${code}`);
  await expect(visitor).toHaveURL(`/host?code=${code}`);
  await visitor.getByLabel("Game password").fill("open sesame");
  await visitor.getByRole("button", { name: "Open game" }).click();
  await expect(visitor.getByRole("heading", { level: 1, name })).toBeVisible();
  await device.close();
});

test("a game needs a password of at least 6 characters here", async ({ page, request }) => {
  await page.goto("/host");
  await page.getByLabel("Name", { exact: true }).fill(unique("Short"));
  await page.getByLabel(/^Password/).fill("five5");
  await page.getByRole("button", { name: "Create game" }).click();
  await expect(page.getByText("A password needs at least 6 characters.")).toBeVisible();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue(/^Short /);
  await scan(page);

  // The browser insists on a password. A request without one is refused by the server too.
  const response = await request.post("/host?/create", {
    form: { name: "No password" },
    headers: { origin: OPEN_SERVER, accept: "text/html" },
  });
  expect(response.status()).toBe(400);
});

test("the home page says when games are deleted", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByText("Games on this server are deleted 24 hours after they are created."),
  ).toBeVisible();
});

test("this server has no admin sign-in", async ({ request }) => {
  const response = await request.post("/host?/admin", {
    form: { password: "anything" },
    headers: { origin: OPEN_SERVER, accept: "text/html" },
  });
  expect(response.status()).toBe(404);
});
