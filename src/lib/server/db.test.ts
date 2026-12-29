import { copyFileSync, existsSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, test } from "vitest";
import { newCode, openDatabase } from "./db.ts";

// The tables of the app before the rebuild, as its database has them.
const LEGACY_SCHEMA = `
  CREATE TABLE games (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, password_hash TEXT, device_token TEXT NOT NULL,
    theme TEXT DEFAULT 'light', sound_enabled INTEGER DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, ended_at TIMESTAMP, winner_id INTEGER,
    FOREIGN KEY (winner_id) REFERENCES players(id) ON DELETE SET NULL
  );
  CREATE INDEX idx_games_created_at ON games(created_at);
  CREATE TABLE players (
    id INTEGER PRIMARY KEY AUTOINCREMENT, game_id TEXT NOT NULL, name TEXT NOT NULL,
    image_path TEXT, total_score INTEGER DEFAULT 0, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
  );
  CREATE INDEX idx_players_game_id ON players(game_id);
  CREATE TABLE tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT, game_id TEXT NOT NULL, name TEXT NOT NULL, notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
  );
  CREATE TABLE scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT, task_id INTEGER NOT NULL, player_id INTEGER NOT NULL,
    score INTEGER NOT NULL DEFAULT 0, bonus_points INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE,
    UNIQUE(task_id, player_id)
  );
  CREATE TABLE game_actions (id INTEGER PRIMARY KEY AUTOINCREMENT, game_id TEXT NOT NULL);
  CREATE VIEW game_standings AS
    SELECT p.id AS player_id, p.total_score FROM players p LEFT JOIN scores s ON p.id = s.player_id;
`;

// Each player's total, by game and player name, in a form two databases can be compared by.
const LEGACY_TOTALS = `
  SELECT g.name AS game, p.name AS player, coalesce(sum(s.score + coalesce(s.bonus_points, 0)), 0) AS total
  FROM players p JOIN games g ON g.id = p.game_id LEFT JOIN scores s ON s.player_id = p.id
  GROUP BY p.id ORDER BY g.created_at, p.id`;
const TOTALS = `
  SELECT g.name AS game, p.name AS player, coalesce(sum(s.score + s.bonus), 0) AS total
  FROM players p JOIN games g ON g.id = p.game_id LEFT JOIN scores s ON s.player_id = p.id
  GROUP BY p.id ORDER BY g.created_at, p.id`;

const tempPath = () => join(mkdtempSync(join(tmpdir(), "tm-tools-")), "db", "tm-tools.db");
const count = (db: DatabaseSync, table: string) =>
  (db.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;
const tables = (db: DatabaseSync) =>
  (
    db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%'",
      )
      .all() as { name: string }[]
  )
    .map((row) => row.name)
    .sort();

function legacyDatabase(): string {
  const path = join(mkdtempSync(join(tmpdir(), "tm-tools-")), "tm-tools.db");
  const db = new DatabaseSync(path);
  // The old app did not enforce foreign keys.
  db.exec("PRAGMA foreign_keys = OFF");
  db.exec(LEGACY_SCHEMA);
  db.exec(`
    INSERT INTO games (id, name, device_token, password_hash, created_at, ended_at, winner_id) VALUES
      ('aaaa-1', 'First', 'token', 'old-hash', '2025-08-23 21:03:44', '2025-08-23T21:39:40.849Z', 1),
      ('bbbb-2', 'Second', 'token', NULL, '2026-08-29 23:45:00', NULL, NULL);
    INSERT INTO players (id, game_id, name, image_path, total_score) VALUES
      (1, 'aaaa-1', 'Alex', '/uploads/players/alex.jpeg', 99),
      (2, 'aaaa-1', 'Bea', NULL, 99),
      (3, 'bbbb-2', 'Chidi', NULL, 0);
    INSERT INTO tasks (id, game_id, name, notes) VALUES
      (1, 'aaaa-1', 'Eat the most watermelon', 'a note'),
      (2, 'aaaa-1', 'Hide the pineapple', NULL);
    INSERT INTO scores (task_id, player_id, score, bonus_points) VALUES
      (1, 1, 5, 0), (1, 2, 3, 1), (2, 1, -2, NULL), (2, 2, '4', 0);
  `);
  // A score whose player was removed.
  db.exec("INSERT INTO scores (task_id, player_id, score) VALUES (1, 42, 5)");
  db.close();
  return path;
}

test("a new database gets the tables and the latest version", () => {
  const path = tempPath();
  const db = openDatabase(path);
  expect(tables(db)).toEqual(["games", "players", "scores", "session_games", "sessions", "tasks"]);
  expect(db.prepare("PRAGMA user_version").get()).toEqual({ user_version: 6 });
  expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
  // A new database has nothing worth a copy.
  expect(readdirSync(join(path, ".."))).not.toContainEqual(expect.stringContaining("before"));
});

test("the old app's database is converted with every game, player, task and score", () => {
  const path = legacyDatabase();
  const db = openDatabase(path);

  expect(tables(db)).toEqual(["games", "players", "scores", "session_games", "sessions", "tasks"]);
  expect(db.prepare("SELECT name, created_at, ended_at, password_hash FROM games").all()).toEqual([
    {
      name: "First",
      created_at: "2025-08-23T21:03:44.000Z",
      ended_at: "2025-08-23T21:39:40.849Z",
      password_hash: null,
    },
    {
      name: "Second",
      created_at: "2026-08-29T23:45:00.000Z",
      ended_at: null,
      password_hash: null,
    },
  ]);
  const codes = (db.prepare("SELECT code FROM games").all() as { code: string }[]).map(
    (row) => row.code,
  );
  expect(new Set(codes).size).toBe(2);
  for (const code of codes) expect(code).toMatch(/^[A-HJ-NP-Z]{4}$/);

  expect(db.prepare("SELECT name, picture FROM players ORDER BY id").all()).toEqual([
    { name: "Alex", picture: "alex.jpeg" },
    { name: "Bea", picture: null },
    { name: "Chidi", picture: null },
  ]);
  expect(count(db, "tasks")).toBe(2);
  // Five scores went in. The one without a player is left out.
  expect(count(db, "scores")).toBe(4);
  expect(db.prepare(TOTALS).all()).toEqual([
    { game: "First", player: "Alex", total: 3 },
    { game: "First", player: "Bea", total: 8 },
    { game: "Second", player: "Chidi", total: 0 },
  ]);
});

test("the database is copied before it is converted, and only then", () => {
  const path = legacyDatabase();
  const copies = () => readdirSync(join(path, "..")).filter((name) => name.includes(".before-v6."));
  openDatabase(path).close();
  expect(copies()).toHaveLength(1);

  const copy = new DatabaseSync(join(path, "..", copies()[0]));
  expect(count(copy, "game_actions")).toBe(0);
  expect(count(copy, "scores")).toBe(5);

  openDatabase(path).close();
  expect(copies()).toHaveLength(1);
});

test("a failed migration leaves the database as it was", () => {
  const path = legacyDatabase();
  const broken = new DatabaseSync(path);
  broken.exec("ALTER TABLE players DROP COLUMN image_path");
  broken.close();

  expect(() => openDatabase(path)).toThrow(/image_path/);
  const after = new DatabaseSync(path);
  expect(after.prepare("PRAGMA user_version").get()).toEqual({ user_version: 0 });
  expect(count(after, "games")).toBe(2);
  expect(tables(after)).toContain("game_standings");
});

test("a database from a newer version is refused", () => {
  const path = tempPath();
  openDatabase(path).exec("PRAGMA user_version = 99");
  expect(() => openDatabase(path)).toThrow(/newer Taskmaster Tools/);
});

test("deleting a game deletes its players, tasks and scores", () => {
  const db = openDatabase(legacyDatabase());
  db.exec("DELETE FROM games WHERE name = 'First'");
  expect([count(db, "players"), count(db, "tasks"), count(db, "scores")]).toEqual([1, 0, 0]);
});

test("game codes are four letters without I or O", () => {
  for (let i = 0; i < 200; i++) expect(newCode()).toMatch(/^[A-HJ-NP-Z]{4}$/);
});

// Jason's real games. The file is not in git, so this runs only where it exists.
const REAL = "data/backup-2026-12-23/tm-tools.db";
test.skipIf(!existsSync(REAL))("the real database keeps all 8 games and every total", () => {
  const path = join(mkdtempSync(join(tmpdir(), "tm-tools-")), "tm-tools.db");
  copyFileSync(REAL, path);
  const old = new DatabaseSync(path);
  const expected = {
    games: count(old, "games"),
    players: count(old, "players"),
    tasks: count(old, "tasks"),
    totals: old.prepare(LEGACY_TOTALS).all(),
  };
  old.close();
  expect(expected.games).toBe(8);

  const db = openDatabase(path);
  expect({
    games: count(db, "games"),
    players: count(db, "players"),
    tasks: count(db, "tasks"),
    totals: db.prepare(TOTALS).all(),
  }).toEqual(expected);
});
