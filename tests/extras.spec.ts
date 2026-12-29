import {
  addPlayers,
  createGame,
  expect,
  scan,
  score,
  signInAsAdmin,
  test,
  unique,
} from "./fixtures.ts";

test("the host plays sounds on the scoreboard", async ({ page: host, context }) => {
  await signInAsAdmin(host);
  const code = await createGame(host, unique("Loud"));
  await addPlayers(host, ["Alex", "Cami"]);
  const board = await context.newPage();
  await board.goto(`/${code}`);
  const playing = () => board.locator("main").getAttribute("data-playing");

  // Sound is on from the start. A browser holds it back until the page is touched anywhere.
  await board.locator("main").click({ position: { x: 300, y: 600 } });
  await expect(board.getByRole("button", { name: "Turn sound off" })).toBeVisible();
  await expect(board.getByText("Tap the screen for sound")).toBeHidden();
  expect(await playing()).toBeNull();

  // A tap on the soundboard keeps what the host has entered so far.
  await host.getByLabel("Bonus points for Cami").fill("2");
  await host.getByRole("button", { name: "long tone" }).click();
  await expect.poll(playing).toBe("long-tone.wav");
  await expect(host.getByLabel("Bonus points for Cami")).toHaveValue("2");
  await host.getByRole("button", { name: "Clear the form" }).click();
  await expect(host.getByLabel("Bonus points for Cami")).toHaveValue("");
  await host.getByRole("button", { name: "Stop the sound" }).click();
  await expect.poll(playing).toBeNull();
  await scan(host);
  await scan(board);

  // The volume is the game's. It is still set after a visit to another page.
  const saved = host.waitForResponse((answer) => answer.url().includes("?/volume"));
  await host.getByLabel("Volume").fill("40");
  await saved;

  // A sound of its own for saved scores.
  await host.getByRole("link", { name: "Setup", exact: true }).click();
  await host.getByLabel("When scores are saved").selectOption({ label: "long tone" });
  await host.getByRole("button", { name: "Save sounds" }).click();
  await expect(host.getByRole("status")).toHaveText("The sounds are saved.");
  await expect(host.getByLabel("When scores are saved")).toHaveValue("long-tone.wav");
  await scan(host);
  await host.getByRole("link", { name: "Score", exact: true }).click();
  await expect(host.getByLabel("Volume")).toHaveValue("40");
  await score(host, { Alex: 1, Cami: 2 });
  await expect.poll(playing).toBe("long-tone.wav");
  await board.getByRole("button", { name: "Turn sound off" }).click();
  expect(await playing()).toBeNull();
  await expect(board.getByRole("button", { name: "Turn sound on" })).toBeVisible();
});

test("a countdown reaches zero on every screen and plays its sound", async ({
  page: host,
  context,
}) => {
  await signInAsAdmin(host);
  const code = await createGame(host, unique("Count"));
  const board = await context.newPage();
  await board.goto(`/${code}`);
  await board.locator("main").click({ position: { x: 300, y: 600 } });
  await expect(board.getByRole("button", { name: "Turn sound off" })).toBeVisible();

  await host.getByLabel("Minutes").fill("0");
  await host.getByLabel("Seconds").fill("0");
  await host.getByRole("button", { name: "Start countdown" }).click();
  await expect(host.getByRole("alert")).toHaveText("Give a time between 1 second and 100 minutes.");
  await scan(host);

  await host.getByLabel("Seconds").fill("3");
  await host.getByLabel("Sound at the end").selectOption({ label: "beep" });
  await host.getByRole("button", { name: "Start countdown" }).click();
  // It counts down from three seconds, and a screen opened later joins in.
  await expect(board.locator("time")).toHaveText(/^0:0[12]\.\d$/);
  const late = await context.newPage();
  await late.goto(`/${code}`);
  await expect(late.locator("time")).toHaveText(/^0:0[012]\.\d$/);
  expect(await board.locator("main").getAttribute("data-playing")).toBeNull();

  await expect
    .poll(() => board.locator("main").getAttribute("data-playing"), { intervals: [100] })
    .toBe("beep.wav");
  for (const screen of [board, late, host]) {
    await expect(screen.locator("time")).toHaveText("0:00.0");
  }

  // The form remembers the time and the sound, and a reset brings the stopwatch back.
  await host.reload();
  await expect(host.getByLabel("Seconds")).toHaveValue("3");
  await expect(host.getByLabel("Sound at the end")).toHaveValue("beep.wav");
  await host.getByRole("button", { name: "Reset" }).click();
  await expect(board.locator("time")).toBeHidden();
  await host.getByRole("button", { name: "Start", exact: true }).click();
  await expect(board.locator("time")).toHaveText(/^0:0[01]\.\d$/);
});

test("a stopwatch started by the host shows the same time on every screen", async ({
  page: host,
  context,
}) => {
  await signInAsAdmin(host);
  const code = await createGame(host, unique("Timed"));
  const board = await context.newPage();
  await board.goto(`/${code}`);
  const seconds = async (time: ReturnType<typeof board.locator>) => {
    const [minutes, rest] = ((await time.textContent()) ?? "").split(":");
    return Number(minutes) * 60 + Number(rest);
  };

  await expect(board.locator("time")).toBeHidden();
  await host.getByRole("button", { name: "Start", exact: true }).click();
  await expect(board.locator("time")).toBeVisible();
  await scan(board);

  // A screen opened later starts from the time so far, not from zero.
  await board.waitForTimeout(1500);
  const late = await context.newPage();
  await late.goto(`/${code}`);
  expect(await seconds(late.locator("time"))).toBeGreaterThan(1.4);

  await host.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(host.getByRole("button", { name: "Start", exact: true })).toBeVisible();
  const stopped = await host.locator("time").textContent();
  expect(await seconds(host.locator("time"))).toBeGreaterThan(1.4);
  await expect(board.locator("time")).toHaveText(stopped ?? "");
  await expect(late.locator("time")).toHaveText(stopped ?? "");
  await scan(host);

  await host.getByRole("button", { name: "Reset" }).click();
  await expect(host.locator("time")).toHaveText("0:00.0");
  await expect(board.locator("time")).toBeHidden();
  await expect(late.locator("time")).toBeHidden();
});

test("the scoreboard fills the screen", async ({ page: host, context, browserName }) => {
  test.skip(browserName !== "chromium", "Only Chromium goes full screen without a real screen.");
  await signInAsAdmin(host);
  const code = await createGame(host, unique("Full"));
  const board = await context.newPage();
  await board.goto(`/${code}`);
  const full = () => board.evaluate(() => document.fullscreenElement !== null);
  await board.getByRole("button", { name: "Full screen" }).click();
  await expect.poll(full).toBe(true);
  await board.getByRole("button", { name: "Full screen" }).click();
  await expect.poll(full).toBe(false);
});
