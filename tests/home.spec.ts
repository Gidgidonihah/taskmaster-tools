import { createGame, expect, scan, signInAsAdmin, test, unique } from "./fixtures.ts";

test("the home page loads and passes the accessibility scan", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Taskmaster Tools");
  await scan(page);
});

test("a code that is wrong or unknown gets a message", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Game code").fill("12");
  await page.getByRole("button", { name: "Watch the scoreboard" }).click();
  await expect(page.getByText("A game code is 4 letters.")).toBeVisible();
  await expect(page.getByLabel("Game code")).toHaveValue("12");
  await scan(page);

  await page.getByLabel("Game code").fill("zzzz");
  await page.getByRole("button", { name: "Watch the scoreboard" }).click();
  await expect(page.getByText("No game has the code ZZZZ.")).toBeVisible();
});

test("a code typed in lower case opens the game's scoreboard", async ({ page }) => {
  await signInAsAdmin(page);
  const name = unique("Lower case");
  const code = await createGame(page, name);

  await page.goto("/");
  await page.getByLabel("Game code").fill(` ${code.toLowerCase()} `);
  await page.getByRole("button", { name: "Watch the scoreboard" }).click();
  await expect(page).toHaveURL(`/${code}`);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await scan(page);

  await page.goto(`/${code.toLowerCase()}`);
  await expect(page).toHaveURL(`/${code}`);
});

test("an address with no game answers not found", async ({ page }) => {
  for (const path of ["/ZZZZ", "/not-a-code", "/host/ZZZZ"]) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("No game has that code.");
  }
  await scan(page);
});

test("the health route answers", async ({ request }) => {
  const response = await request.get("/health");
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});

test("pages are sent with a security header that allows no inline script or style", async ({
  request,
}) => {
  const headers = (await request.get("/")).headers();
  const policy = headers["content-security-policy"];
  expect(policy).toContain("default-src 'self'");
  expect(policy).toMatch(/script-src 'self' 'nonce-[^']+'(;|$)/);
  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).not.toContain("unsafe-inline");
  expect(policy).not.toContain("unsafe-eval");
  expect(headers["x-content-type-options"]).toBe("nosniff");
});
