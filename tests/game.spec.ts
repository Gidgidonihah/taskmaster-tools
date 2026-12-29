import { ADMIN_SERVER } from "../playwright.config.ts";
import { createGame, expect, scan, signInAsAdmin, test, unique } from "./fixtures.ts";

// The smallest picture there is: one pixel.
const PICTURE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

const sizes = {
  "an iPad": { width: 1180, height: 820 },
  "a phone": { width: 390, height: 844 },
};

for (const [device, viewport] of Object.entries(sizes)) {
  test.describe(`on ${device}`, () => {
    test.use({ viewport });

    test("a whole game: players, planned tasks, scores and corrections", async ({ page }) => {
      await signInAsAdmin(page);
      const name = unique("Whole");
      const code = await createGame(page, name);
      const status = page.getByRole("status");
      const row = (text: string) => page.getByRole("listitem").filter({ hasText: text });
      const points = (player: string, number: string) =>
        page
          .getByRole("group", { name: `Points for ${player}` })
          .getByText(number, { exact: true });

      // Players, one of them with a picture.
      await scan(page);
      await page.getByRole("link", { name: "Add players in Setup." }).click();
      await expect(page.getByRole("heading", { name: "Players" })).toBeVisible();
      for (const player of ["Alex", "Cami", "Sam", "Mistake"]) {
        await page.getByLabel("Name", { exact: true }).fill(player);
        if (player === "Alex") {
          await page
            .getByLabel("Picture (optional)")
            .setInputFiles({ name: "alex.png", mimeType: "image/png", buffer: PICTURE });
        }
        await page.getByRole("button", { name: "Add player" }).click();
        await expect(status).toHaveText("The player is added.");
        await expect(row(player)).toBeVisible();
      }
      const picture = page.locator('main img[src^="/pictures/"]');
      await expect(picture).toHaveCount(1);
      expect(await picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(512);
      await scan(page);

      await page.getByLabel("Name", { exact: true }).fill("Not a picture");
      await page
        .getByLabel("Picture (optional)")
        .setInputFiles({ name: "notes.png", mimeType: "image/png", buffer: Buffer.from("words") });
      await page.getByRole("button", { name: "Add player" }).click();
      await expect(
        page.getByText("That file is not a picture this server can read."),
      ).toBeVisible();
      await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Not a picture");
      await scan(page);

      await page.getByRole("link", { name: "Edit Sam" }).click();
      await expect(page.getByRole("heading", { name: "Edit Sam" })).toBeVisible();
      await page.getByLabel("Name", { exact: true }).fill("Samuel");
      await page.getByRole("button", { name: "Save changes" }).click();
      await expect(status).toHaveText("The player is changed.");
      await expect(row("Samuel")).toBeVisible();

      await page.getByRole("button", { name: "Remove Mistake" }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Remove player" }).click();
      await expect(status).toHaveText("The player is removed.");
      await expect(row("Mistake")).toBeHidden();

      // Planned tasks. One has no name.
      for (const task of ["Tower", "", "Egg"]) {
        await page.getByLabel("Task", { exact: true }).fill(task);
        await page.getByRole("button", { name: "Add task" }).click();
        await expect(status).toHaveText("The task is added.");
      }
      await expect(row("Task 2")).toBeVisible();
      await page.getByRole("link", { name: "Rename Tower" }).click();
      await expect(page.getByRole("heading", { name: "Rename: Tower" })).toBeVisible();
      await scan(page);
      await page.getByLabel("Task name (optional)").fill("Tall tower");
      await page.getByRole("button", { name: "Save changes" }).click();
      await expect(status).toHaveText("The task is renamed.");
      await page.getByRole("button", { name: "Remove Task 2" }).click();
      await expect(status).toHaveText("The task is removed.");
      await expect(row("Task 2")).toBeHidden();
      await scan(page);

      // Score the first planned task, with a bonus point.
      await page.getByRole("link", { name: "Score", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Score a task" })).toBeVisible();
      await expect(page.getByLabel("Task", { exact: true })).toHaveValue(/\d+/);
      await expect(page.getByLabel("Task name (optional)")).toBeHidden();
      // Three players, so the numbers to pick from are 0 to 3.
      await expect(
        page.getByRole("group", { name: "Points for Alex" }).getByRole("radio"),
      ).toHaveCount(4);
      await points("Alex", "3").click();
      await points("Cami", "2").click();
      await page.getByLabel("Bonus points for Cami").fill("1");
      await points("Samuel", "0").click();
      await page.getByRole("button", { name: "Save scores" }).click();
      await expect(status).toHaveText("The scores are saved.");
      const standings = page.getByRole("region", { name: "Standings" }).getByRole("listitem");
      await expect(standings).toHaveText([/Alex\s*3/, /Cami\s*3/, /Samuel\s*0/]);
      await expect(row("Tall tower")).toContainText("Alex 3 · Cami 2 +1 bonus · Samuel 0");
      await scan(page);

      // A task that was not planned, sent with a score missing.
      await page
        .getByLabel("Task", { exact: true })
        .selectOption({ label: "A task that is not planned…" });
      await page.getByLabel("Task name (optional)").fill("Surprise");
      await points("Alex", "1").click();
      await page.getByRole("button", { name: "Save scores" }).click();
      await expect(page.getByText("Give Cami a score.")).toBeVisible();
      await expect(page.getByText("Give Samuel a score.")).toBeVisible();
      await expect(page.getByLabel("Task name (optional)")).toHaveValue("Surprise");
      await expect(
        page.getByRole("group", { name: "Points for Alex" }).getByRole("radio", { name: "1" }),
      ).toBeChecked();
      await scan(page);
      await points("Cami", "2").click();
      await points("Samuel", "0").click();
      await page.getByRole("button", { name: "Save scores" }).click();
      await expect(status).toHaveText("The scores are saved.");
      await expect(standings).toHaveText([/Cami\s*5/, /Alex\s*4/, /Samuel\s*0/]);

      // Correct a score, then delete a task.
      await page.getByRole("link", { name: "Edit scores of Surprise" }).click();
      await expect(page.getByRole("heading", { name: "Edit scores: Surprise" })).toBeVisible();
      await expect(
        page.getByRole("group", { name: "Points for Cami" }).getByRole("radio", { name: "2" }),
      ).toBeChecked();
      await scan(page);
      await points("Cami", "3").click();
      await page.getByRole("button", { name: "Save changes" }).click();
      await expect(status).toHaveText("The task is changed.");
      await expect(standings).toHaveText([/Cami\s*6/, /Alex\s*4/, /Samuel\s*0/]);

      await page.getByRole("button", { name: "Delete Tall tower" }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Delete task" }).click();
      await expect(status).toHaveText("The task is deleted.");
      await expect(standings).toHaveText([/Cami\s*3/, /Alex\s*1/, /Samuel\s*0/]);

      // The scoreboard link as a QR code.
      await page.getByRole("button", { name: "Show QR code" }).click();
      const qr = page.getByRole("dialog", { name: "Watch the scoreboard" });
      await expect(qr.getByRole("img", { name: "QR code for the scoreboard" })).toBeVisible();
      await scan(page);
      await page.keyboard.press("Escape");
      await expect(qr).toBeHidden();
      const image = await page.request.get(`/${code}/qr.svg`);
      expect(image.headers()["content-type"]).toBe("image/svg+xml");

      // End the game from the Score page. An ended game refuses every change.
      await page.getByRole("button", { name: "End game…" }).click();
      await page.getByRole("dialog").getByRole("button", { name: "End game" }).click();
      await expect(status).toHaveText("The game has ended.");
      await expect(page.getByRole("button", { name: "Save scores" })).toBeHidden();
      await expect(page.getByRole("link", { name: /Edit scores/ })).toBeHidden();
      await scan(page);
      const headers = { origin: ADMIN_SERVER, accept: "text/html" };
      for (const action of ["?/score", "?/deleteTask", "/setup?/addPlayer", "/setup?/addTask"]) {
        const refused = await page.request.post(`/host/${code}${action}`, {
          form: { name: "Late" },
          headers,
        });
        expect(refused.status(), action).toBe(409);
      }
      await page.getByRole("link", { name: "Setup", exact: true }).click();
      await expect(page.getByRole("button", { name: "Add player" })).toBeHidden();
      await expect(row("Late")).toBeHidden();
      await scan(page);
      await page.getByRole("button", { name: "Reopen game" }).click();
      await expect(page.getByRole("button", { name: "Add player" })).toBeVisible();

      // A new game with the same players and no scores.
      const next = unique("Next");
      await page.goto("/host");
      await page.getByLabel("Name", { exact: true }).fill(next);
      await page
        .getByLabel("Start with the players from")
        .selectOption({ label: `${name} (3 players)` });
      await page.getByRole("button", { name: "Create game" }).click();
      await expect(page.getByRole("heading", { level: 1, name: next })).toBeVisible();
      await expect(standings).toHaveText([/Alex\s*0/, /Cami\s*0/, /Samuel\s*0/]);
      await expect(page.locator('main img[src^="/pictures/"]')).toHaveCount(2);
    });
  });
}

test("a game is played with the keyboard alone", async ({ page, browserName }) => {
  await signInAsAdmin(page);
  await createGame(page, unique("Keys"));
  // Safari reaches links with Option and Tab.
  const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
  const tabTo = async (name: string, role: "link" | "button" | "textbox" | "radio", nth = 0) => {
    const target = page.getByRole(role, { name, exact: true }).nth(nth);
    for (let presses = 0; presses < 80; presses++) {
      await page.keyboard.press(tab);
      if (await target.evaluate((element) => element === document.activeElement)) return;
    }
    throw new Error(`Tab never reached the ${role} "${name}".`);
  };
  const status = page.getByRole("status");

  await tabTo("Add players in Setup.", "link");
  await page.keyboard.press("Enter");
  for (const player of ["Alex", "Cami"]) {
    await tabTo("Name", "textbox");
    await page.keyboard.type(player);
    await page.keyboard.press("Enter");
    await expect(status).toHaveText("The player is added.");
    await expect(page.getByRole("listitem").filter({ hasText: player })).toBeVisible();
  }
  await tabTo("Task", "textbox");
  await page.keyboard.type("Tower");
  await page.keyboard.press("Enter");
  await expect(status).toHaveText("The task is added.");

  await tabTo("Score", "link");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Save scores" })).toBeVisible();
  // Tab reaches the first number of a player, and the arrow keys choose one.
  await tabTo("0", "radio");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await tabTo("0", "radio", 1);
  await page.keyboard.press("ArrowRight");
  await tabTo("Save scores", "button");
  await page.keyboard.press("Enter");
  await expect(status).toHaveText("The scores are saved.");
  await expect(page.getByRole("region", { name: "Standings" }).getByRole("listitem")).toHaveText([
    /Alex\s*2/,
    /Cami\s*1/,
  ]);

  await tabTo("End game…", "button");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: /^End / })).toBeVisible();
  await tabTo("End game", "button");
  await page.keyboard.press("Enter");
  await expect(status).toHaveText("The game has ended.");
});
