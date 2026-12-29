import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { openDatabase } from "./db.ts";
import {
  allGames,
  createGame,
  deleteGame,
  deleteOldGames,
  endGame,
  gameByCode,
  gamePasswordMatches,
  reopenGame,
  sessionGames,
  startCountdown,
  stopwatch,
} from "./games.ts";
import {
  deleteOldSessions,
  endSession,
  grantGame,
  makeAdmin,
  mayHost,
  readSession,
  startSession,
} from "./sessions.ts";

function setup() {
  const dataDir = mkdtempSync(join(tmpdir(), "tm-tools-"));
  return { dataDir, db: openDatabase(join(dataDir, "db", "tm-tools.db")) };
}

test("a new game has a code, is live and has no players", () => {
  const { db } = setup();
  const game = createGame(db, "Friday");
  expect(game).toMatchObject({ name: "Friday", hasPassword: false, endedAt: null, players: 0 });
  expect(game.code).toMatch(/^[A-HJ-NP-Z]{4}$/);
  expect(gameByCode(db, game.code)).toEqual(game);
  expect(gameByCode(db, "NOPE")).toBeUndefined();
});

test("a game's password opens that game and no other", () => {
  const { db } = setup();
  const locked = createGame(db, "Locked", "hunter22");
  const open = createGame(db, "No password");
  expect(locked.hasPassword).toBe(true);
  expect(gamePasswordMatches(db, locked.id, "hunter22")).toBe(true);
  expect(gamePasswordMatches(db, locked.id, "wrong")).toBe(false);
  // Without a password nothing matches, also not an empty one.
  expect(gamePasswordMatches(db, open.id, "")).toBe(false);
  expect(gamePasswordMatches(db, open.id, "hunter22")).toBe(false);
  expect(gamePasswordMatches(db, 999, "hunter22")).toBe(false);
});

test("ending keeps the game, and reopening makes it live again", () => {
  const { db } = setup();
  const game = createGame(db, "Friday");
  endGame(db, game.id);
  const ended = gameByCode(db, game.code);
  expect(ended?.endedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  // Ending twice keeps the first time.
  endGame(db, game.id);
  expect(gameByCode(db, game.code)?.endedAt).toBe(ended?.endedAt);
  reopenGame(db, game.id);
  expect(gameByCode(db, game.code)?.endedAt).toBeNull();
});

test("deleting a game removes its rows and its picture files", () => {
  const { db, dataDir } = setup();
  const game = createGame(db, "Friday");
  const other = createGame(db, "Saturday");
  const folder = join(dataDir, "uploads", "players");
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, "alex.jpeg"), "");
  writeFileSync(join(folder, "other.jpeg"), "");
  writeFileSync(join(dataDir, "outside.txt"), "");
  const add = db.prepare(
    "INSERT INTO players (game_id, name, picture, created_at) VALUES (?, ?, ?, '2026-01-01T00:00:00.000Z')",
  );
  add.run(game.id, "Alex", "alex.jpeg");
  // A stored name cannot reach a file outside the pictures folder.
  add.run(game.id, "Mallory", "../../outside.txt");
  add.run(other.id, "Bea", "other.jpeg");

  deleteGame(db, game.id, dataDir);
  expect(allGames(db).map((g) => g.name)).toEqual(["Saturday"]);
  expect(existsSync(join(folder, "alex.jpeg"))).toBe(false);
  expect(existsSync(join(folder, "other.jpeg"))).toBe(true);
  expect(existsSync(join(dataDir, "outside.txt"))).toBe(true);
});

test("only games older than the time to live are deleted", () => {
  const { db, dataDir } = setup();
  createGame(db, "Old");
  createGame(db, "New");
  db.exec("UPDATE games SET created_at = '2026-01-01T00:00:00.000Z' WHERE name = 'Old'");
  db.exec("UPDATE games SET created_at = '2026-01-01T23:30:00.000Z' WHERE name = 'New'");
  expect(deleteOldGames(db, 24, dataDir, new Date("2026-01-02T00:00:01.000Z"))).toBe(1);
  expect(allGames(db).map((g) => g.name)).toEqual(["New"]);
});

test("a session hosts the games it was given, and the admin hosts all", () => {
  const { db } = setup();
  const mine = createGame(db, "Mine");
  const theirs = createGame(db, "Theirs");
  const { token, session } = startSession(db);

  expect(mayHost(db, null, mine.id)).toBe(false);
  expect(mayHost(db, session, mine.id)).toBe(false);
  grantGame(db, session.id, mine.id);
  grantGame(db, session.id, mine.id);
  expect(mayHost(db, session, mine.id)).toBe(true);
  expect(mayHost(db, session, theirs.id)).toBe(false);
  expect(sessionGames(db, session.id).map((g) => g.name)).toEqual(["Mine"]);

  makeAdmin(db, session.id, "admin password");
  const admin = readSession(db, token, "admin password");
  expect(admin).toEqual({ id: session.id, admin: true });
  expect(mayHost(db, admin, theirs.id)).toBe(true);
});

test("an admin session stops being admin when the admin password changes or goes", () => {
  const { db } = setup();
  const { token, session } = startSession(db);
  makeAdmin(db, session.id, "admin password");
  expect(readSession(db, token, "another password")?.admin).toBe(false);
  expect(readSession(db, token, undefined)?.admin).toBe(false);
});

test("a session is found by its token only, and not after it ends or expires", () => {
  const { db } = setup();
  const { token, session } = startSession(db);
  expect(readSession(db, token, undefined)).toEqual({ id: session.id, admin: false });
  expect(readSession(db, undefined, undefined)).toBeNull();
  expect(readSession(db, "guess", undefined)).toBeNull();
  // The stored id is not the token.
  expect(readSession(db, session.id, undefined)).toBeNull();

  const later = new Date(Date.now() + 31 * 86_400_000);
  expect(readSession(db, token, undefined, later)).toBeNull();
  deleteOldSessions(db, later);
  expect(db.prepare("SELECT count(*) AS n FROM sessions").get()).toEqual({ n: 0 });

  const again = startSession(db);
  endSession(db, again.session.id);
  expect(readSession(db, again.token, undefined)).toBeNull();
});

test("deleting a game removes it from the sessions that could host it", () => {
  const { db, dataDir } = setup();
  const game = createGame(db, "Friday");
  const { session } = startSession(db);
  grantGame(db, session.id, game.id);
  deleteGame(db, game.id, dataDir);
  expect(sessionGames(db, session.id)).toEqual([]);
});

test("the stopwatch adds up the time it ran", () => {
  const db = openDatabase(join(mkdtempSync(join(tmpdir(), "tm-watch-")), "test.db"));
  const { id, code } = createGame(db, "Friday");
  const read = () => {
    const game = gameByCode(db, code);
    return [game?.stopwatchStartedAt, game?.stopwatchMs];
  };
  stopwatch(db, id, "start", 1000);
  // A second start does not move the first.
  stopwatch(db, id, "start", 1500);
  expect(read()).toEqual([1000, 0]);
  stopwatch(db, id, "stop", 3000);
  stopwatch(db, id, "stop", 9000);
  expect(read()).toEqual([null, 2000]);
  stopwatch(db, id, "start", 10_000);
  stopwatch(db, id, "stop", 10_500);
  expect(read()).toEqual([null, 2500]);
  stopwatch(db, id, "reset");
  expect(read()).toEqual([null, 0]);

  // A countdown starts from zero, and a reset makes it a stopwatch again.
  stopwatch(db, id, "start", 20_000);
  startCountdown(db, id, 90_000, "horn.mp3", 30_000);
  expect(read()).toEqual([30_000, 0]);
  expect(gameByCode(db, code)).toMatchObject({ countingDown: true, countdownMs: 90_000 });
  stopwatch(db, id, "reset");
  expect(gameByCode(db, code)).toMatchObject({
    countingDown: false,
    countdownMs: 90_000,
    countdownSound: "horn.mp3",
  });
});
