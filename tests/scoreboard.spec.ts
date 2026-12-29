import { type ChildProcess, spawn } from "node:child_process";
import { rmSync } from "node:fs";
import type { Page } from "@playwright/test";
import { createGame, expect, scan, signInAsAdmin, test, unique } from "./fixtures.ts";

/** From a new game's Score page: adds the players in Setup and comes back. */
async function addPlayers(host: Page, names: string[]) {
  await host.getByRole("link", { name: "Add players in Setup." }).click();
  await expect(host.getByRole("heading", { name: "Players" })).toBeVisible();
  for (const name of names) {
    await host.getByLabel("Name", { exact: true }).fill(name);
    await host.getByRole("button", { name: "Add player" }).click();
    await expect(host.getByRole("listitem").filter({ hasText: name })).toBeVisible();
  }
  await host.getByRole("link", { name: "Score", exact: true }).click();
  await expect(host.getByRole("heading", { name: "Score a task" })).toBeVisible();
}

/** Scores a task that was not planned. */
async function score(host: Page, points: Record<string, number>) {
  for (const [player, number] of Object.entries(points)) {
    await host
      .getByRole("group", { name: `Points for ${player}` })
      .getByText(String(number), { exact: true })
      .click();
  }
  await host.getByRole("button", { name: "Save scores" }).click();
  await expect(host.getByRole("status")).toHaveText("The scores are saved.");
}

/** Waits for every animation that ends. A page that is fading in fails the contrast check. */
async function settled(board: Page) {
  await board.evaluate(async () => {
    const ending = document
      .getAnimations()
      .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity);
    await Promise.all(ending.map((animation) => animation.finished));
  });
}

test("the scoreboard follows the host, from the first player to the winner", async ({
  page: host,
  context,
}) => {
  await signInAsAdmin(host);
  const code = await createGame(host, unique("Live"));
  const board = await context.newPage();
  await board.setViewportSize({ width: 1920, height: 1080 });
  // The stored screenshots leave the background photo out. With it each one is several megabytes.
  await board.route("**/theme/background.jpg", (route) => route.fulfill({ status: 404 }));
  await board.goto(`/${code}`);
  const players = board.locator(".player");
  await expect(board.getByText("There are no players yet.")).toBeAttached();
  await scan(board);

  // A player without a picture is shown by name. Each appears without a reload.
  await addPlayers(host, ["Alex", "Cami", "Sam"]);
  await expect(players).toHaveText([/Alex\s*0/, /Cami\s*0/, /Sam\s*0/]);
  await expect(board.locator(".leader")).toHaveCount(0);

  // A task's scores arrive. The players slide to their places, lowest on the left.
  await score(host, { Alex: 1, Cami: 3, Sam: 2 });
  await expect
    .poll(() =>
      board.evaluate(() =>
        document
          .getAnimations()
          .some((animation) => (animation.effect as KeyframeEffect).target?.matches(".player")),
      ),
    )
    .toBe(true);
  await settled(board);
  await expect(players).toHaveText([/Alex\s*1/, /Sam\s*2/, /Cami\s*3/]);
  await expect(players.nth(2)).toHaveClass(/leader/);
  await expect(board.locator(".leader")).toHaveCount(1);
  const lefts = await players.evaluateAll((all) =>
    all.map((player) => player.getBoundingClientRect().left),
  );
  expect(lefts).toEqual(lefts.toSorted((a, b) => a - b));
  await expect(board.getByRole("status")).toHaveText("Cami 3, Sam 2, Alex 1");
  await scan(board);
  await expect(board).toHaveScreenshot("mid-game.png");

  // Hidden: no totals, and the order players joined in. New scores change nothing.
  await host.getByRole("button", { name: "Hide scores on the scoreboard" }).click();
  await expect(host.getByRole("status")).toHaveText("The scoreboard now hides the scores.");
  await scan(host);
  await expect(players).toHaveText([/Alex\s*\?/, /Cami\s*\?/, /Sam\s*\?/]);
  await expect(board.getByRole("status")).toHaveText("The scores are hidden.");
  await score(host, { Alex: 3, Cami: 0, Sam: 0 });
  await expect(players).toHaveText([/Alex\s*\?/, /Cami\s*\?/, /Sam\s*\?/]);
  await host.getByRole("button", { name: "Show scores on the scoreboard" }).click();
  await expect(players).toHaveText([/Sam\s*2/, /Cami\s*3/, /Alex\s*4/]);

  // The link for the audience.
  await board.getByRole("button", { name: "Show the QR code" }).click();
  const share = board.getByRole("dialog", { name: "Watch this scoreboard" });
  await expect(share.getByRole("img", { name: "QR code for this scoreboard" })).toBeVisible();
  await expect(share).toContainText(`/${code}`);
  await scan(board);
  await board.keyboard.press("Escape");
  await expect(share).toBeHidden();

  // The end: the winner on top, and everyone else below.
  await host.getByRole("button", { name: "End game…" }).click();
  await host.getByRole("dialog").getByRole("button", { name: "End game" }).click();
  const winner = board.getByRole("dialog", { name: "WINNER!" });
  await expect(winner).toBeVisible();
  await expect(winner.getByRole("listitem")).toHaveText([/Alex\s*with\s*4/, /Cami\s*3/, /Sam\s*2/]);
  await settled(board);
  await scan(board);
  await expect(board).toHaveScreenshot("winner.png");

  // The details open above the winner. A click on them fails if they are underneath.
  await winner.getByRole("button", { name: "View game details" }).click();
  const details = board.getByRole("dialog", { name: "Game details" });
  await expect(details.getByRole("row")).toHaveText([
    /Task\s*Alex\s*Cami\s*Sam/,
    /Task 1\s*1\s*3\s*2/,
    /Task 2\s*3\s*0\s*0/,
    /Total\s*4\s*3\s*2/,
  ]);
  await scan(board);
  await details.getByRole("button", { name: "Close" }).click();
  await expect(details).toBeHidden();
  await winner.getByRole("button", { name: "Close" }).click();
  await expect(winner).toBeHidden();
  await board.getByRole("button", { name: "Show the winner" }).click();
  await expect(winner).toBeVisible();

  // A scoreboard opened after the end shows the winner too.
  await board.reload();
  await expect(winner).toBeVisible();

  await host.getByRole("button", { name: "Reopen game" }).click();
  await expect(winner).toBeHidden();
  await expect(board.getByRole("button", { name: "Show the winner" })).toBeHidden();
});

test("players who tie for the most points share the win", async ({ page: host, context }) => {
  await signInAsAdmin(host);
  const code = await createGame(host, unique("Tie"));
  await addPlayers(host, ["Alex", "Cami", "Sam"]);
  await score(host, { Alex: 2, Cami: 2, Sam: 1 });
  await host.getByRole("button", { name: "End game…" }).click();
  await host.getByRole("dialog").getByRole("button", { name: "End game" }).click();
  const board = await context.newPage();
  await board.goto(`/${code}`);
  const winner = board.getByRole("dialog", { name: "WINNERS!" });
  await expect(winner.getByRole("listitem")).toHaveText([
    /Cami\s*with\s*2/,
    /Alex\s*with\s*2/,
    /Sam\s*1/,
  ]);
});

test("with reduced motion a total changes at once", async ({ page: host, context }) => {
  await signInAsAdmin(host);
  const code = await createGame(host, unique("Still"));
  await addPlayers(host, ["Alex", "Cami"]);
  const board = await context.newPage();
  await board.emulateMedia({ reducedMotion: "reduce" });
  await board.goto(`/${code}`);
  await expect(board.locator(".player")).toHaveCount(2);
  // Counting up to 501 takes two seconds, so one second passes only without it.
  await host.getByLabel("Bonus points for Cami").fill("500");
  await score(host, { Alex: 0, Cami: 1 });
  await expect(board.locator(".player").last()).toHaveText(/Cami\s*501/, { timeout: 1000 });
});

test("the theme's files are served, and nothing outside their folder", async ({ request }) => {
  const photo = await request.get("/theme/background.jpg");
  expect(photo.headers()["content-type"]).toBe("image/jpeg");
  expect((await request.get("/theme/missing.png")).status()).toBe(404);
  expect((await request.get("/theme/%2e%2e/%2e%2e/package.json")).status()).toBe(404);
  expect((await request.get("/theme/fonts/veteran_typewriter.css")).status()).toBe(404);
});

test("an open scoreboard catches up after the server restarts", async ({ browser }, testInfo) => {
  test.setTimeout(90_000);
  // A server of this test's own, without an admin password.
  const port = 4180 + testInfo.parallelIndex;
  const url = `http://localhost:${port}`;
  const dataDir = `.test-data/restart-${port}`;
  rmSync(dataDir, { recursive: true, force: true });
  const start = async () => {
    const server = spawn("node", ["build"], {
      env: { ...process.env, DATA_DIR: dataDir, PORT: String(port), ORIGIN: url },
      stdio: "ignore",
    });
    await expect
      .poll(() =>
        fetch(`${url}/health`).then(
          (answer) => answer.ok,
          () => false,
        ),
      )
      .toBe(true);
    return server;
  };
  const stop = (server: ChildProcess) =>
    new Promise((stopped) => {
      server.once("exit", stopped);
      server.kill("SIGTERM");
    });

  let server = await start();
  try {
    const context = await browser.newContext({ baseURL: url });
    const host = await context.newPage();
    const code = await createGame(host, "Restart", "a long password");
    await addPlayers(host, ["Alex", "Cami"]);
    const board = await context.newPage();
    await board.goto(`/${code}`);
    await expect(board.locator(".player")).toHaveText([/Alex\s*0/, /Cami\s*0/]);

    // The server may not wait for the scoreboard's connection, which never ends by itself.
    const asked = Date.now();
    await stop(server);
    expect(Date.now() - asked).toBeLessThan(5000);
    server = await start();

    await score(host, { Alex: 2, Cami: 1 });
    await expect(board.locator(".player")).toHaveText([/Cami\s*1/, /Alex\s*2/], {
      timeout: 30_000,
    });
    await context.close();
  } finally {
    await stop(server);
  }
});
