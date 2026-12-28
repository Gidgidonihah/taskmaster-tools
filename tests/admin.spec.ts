import { ADMIN_SERVER } from "../playwright.config.ts";
import { createGame, expect, scan, signInAsAdmin, test, unique } from "./fixtures.ts";

// These run against the server that has an admin password.

test("the admin signs in, creates a game and finds it on a second device", async ({
  page,
  browser,
}) => {
  await page.goto("/host");
  await expect(page.getByRole("heading", { name: "Create a game" })).toBeHidden();
  await scan(page);

  await signInAsAdmin(page);
  await scan(page);
  const name = unique("Friday");
  const code = await createGame(page, name);
  expect(code).toMatch(/^[A-HJ-NP-Z]{4}$/);
  await expect(page.locator(".code")).toHaveText(`Game code ${code}`);
  await scan(page);

  // A second device has no cookie. It is sent to the sign-in page, and the admin password opens the game there.
  const device = await browser.newContext();
  const second = await device.newPage();
  await second.goto(`/host/${code}`);
  await expect(second).toHaveURL(`/host?code=${code}`);
  await signInAsAdmin(second);
  await second.getByRole("link", { name }).click();
  await expect(second.getByRole("heading", { level: 1, name })).toBeVisible();
  await device.close();
});

test("a wrong admin password is refused", async ({ page }) => {
  await page.goto("/host");
  await page.getByLabel("Admin password").fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("That is not the admin password.")).toBeVisible();
  await expect(page.getByLabel("Admin password")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("heading", { name: "Create a game" })).toBeHidden();
  await scan(page);
});

test("a game's password opens that game and no other", async ({ page, browser }) => {
  await signInAsAdmin(page);
  const shared = unique("Shared");
  const sharedCode = await createGame(page, shared, "open sesame");
  const privateCode = await createGame(page, unique("Private"));

  const device = await browser.newContext();
  const guest = await device.newPage();
  await guest.goto(`/host/${sharedCode}`);
  await expect(guest.getByLabel("Game code")).toHaveValue(sharedCode);

  await guest.getByLabel("Game password").fill("wrong password");
  await guest.getByRole("button", { name: "Open game" }).click();
  await expect(guest.getByText("That code and password do not match a game.")).toBeVisible();
  await expect(guest.getByLabel("Game code")).toHaveValue(sharedCode);
  await scan(guest);

  await guest.getByLabel("Game password").fill("open sesame");
  await guest.getByRole("button", { name: "Open game" }).click();
  await expect(guest.getByRole("heading", { level: 1, name: shared })).toBeVisible();

  // The guest's list has that one game, and the guest cannot create one.
  await guest.goto("/host");
  await expect(guest.getByRole("heading", { name: "Your games" })).toBeVisible();
  await expect(guest.getByRole("row")).toHaveCount(2);
  await expect(guest.getByRole("heading", { name: "Create a game" })).toBeHidden();

  // Another game stays closed, and so does a game that has no password.
  await guest.goto(`/host/${privateCode}`);
  await expect(guest).toHaveURL(`/host?code=${privateCode}`);
  await guest.getByLabel("Game password").fill("open sesame");
  await guest.getByRole("button", { name: "Open game" }).click();
  await expect(guest.getByText("That code and password do not match a game.")).toBeVisible();
  await device.close();
});

test("an ended game stays in the list and can be reopened", async ({ page }) => {
  await signInAsAdmin(page);
  const name = unique("Ends");
  const code = await createGame(page, name);

  await page.getByRole("button", { name: "End game…" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "End game" }).click();
  await expect(page.getByText(/^This game ended on /)).toBeVisible();
  await scan(page);

  await page.goto("/host");
  const row = page.getByRole("row", { name });
  await expect(row).toContainText("Ended");
  await row.getByRole("link", { name }).click();

  await page.getByRole("button", { name: "Reopen game" }).click();
  await expect(page.getByText("The game is open again.")).toBeVisible();
  await page.goto("/host");
  await expect(page.getByRole("row", { name })).toContainText("Live");
  await expect(page.getByRole("row", { name })).toContainText(code);
});

test("a game is deleted only after a confirmation", async ({ page }) => {
  await signInAsAdmin(page);
  const name = unique("Goes");
  const code = await createGame(page, name);
  const dialog = page.getByRole("dialog", { name: `Delete ${name}?` });
  await page.getByRole("link", { name: "Setup", exact: true }).click();

  await page.getByRole("button", { name: "Delete game…" }).click();
  await expect(dialog).toBeVisible();
  await scan(page);
  await dialog.getByRole("button", { name: "Keep game" }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole("button", { name: "Delete game…" }).click();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

  await page.getByRole("button", { name: "Delete game…" }).click();
  await dialog.getByRole("button", { name: "Delete game" }).click();
  await expect(page).toHaveURL("/host");
  await expect(page.getByRole("link", { name })).toBeHidden();
  expect((await page.goto(`/${code}`))?.status()).toBe(404);
});

test("nobody without access can create, end or delete a game", async ({ page, request }) => {
  await signInAsAdmin(page);
  const name = unique("Guarded");
  const code = await createGame(page, name);

  // The request fixture has no cookie. It sends the forms the way a browser would.
  const post = (path: string, origin = ADMIN_SERVER) =>
    request.post(path, {
      form: { name: "Sneaky" },
      headers: { origin, accept: "text/html" },
      maxRedirects: 0,
    });

  expect((await post("/host?/create")).status()).toBe(403);
  for (const action of ["?/end", "?/reopen", "?/score", "/setup?/delete", "/setup?/addPlayer"]) {
    const response = await post(`/host/${code}${action}`);
    expect(response.status()).toBe(303);
    expect(response.headers().location).toBe(`/host?code=${code}`);
  }
  // A form on another site cannot post here, with or without a cookie.
  expect((await post("/host?/admin", "https://elsewhere.example")).status()).toBe(403);

  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByRole("button", { name: "End game…" })).toBeVisible();
  await page.goto(`/host/${code}/setup`);
  await expect(page.getByText("Sneaky")).toBeHidden();
  await page.goto("/host");
  await expect(page.getByText("Sneaky")).toBeHidden();
});

test("a name with HTML in it is shown as text", async ({ page }) => {
  await signInAsAdmin(page);
  const name = unique("<img src=x onerror=alert(1)>");
  const code = await createGame(page, name);
  for (const path of [`/host/${code}`, "/host", `/${code}`]) {
    await page.goto(path);
    await expect(page.getByText(name).first()).toBeVisible();
    await expect(page.locator("img[onerror]")).toHaveCount(0);
  }
});

test("signing out closes the games on this device", async ({ page }) => {
  await signInAsAdmin(page);
  const code = await createGame(page, unique("Left"));
  await page.goto("/host");
  await page.getByRole("button", { name: "Sign out on this device" }).click();
  await expect(page.getByRole("heading", { name: "Sign in as the admin" })).toBeVisible();
  await page.goto(`/host/${code}`);
  await expect(page).toHaveURL(`/host?code=${code}`);
});
