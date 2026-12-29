import { randomInt } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

// No I or O, which read as 1 and 0 on a TV across the room.
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const CODE_LENGTH = 4;

/** A random game code, for example KXQP. The caller checks that it is free. */
export function newCode(): string {
  return Array.from(
    { length: CODE_LENGTH },
    () => CODE_LETTERS[randomInt(CODE_LETTERS.length)],
  ).join("");
}

/**
 * Each entry upgrades the database by one version. The version is SQLite's
 * user_version. Add new entries at the end and never change an old one,
 * because existing databases have already run it.
 */
const migrations: ((db: DatabaseSync) => void)[] = [
  createTables,
  createSessions,
  planTasks,
  hideScores,
  soundsAndStopwatch,
  countdown,
];

/** Opens the database, creating or upgrading it as needed. */
export function openDatabase(path: string): DatabaseSync {
  const isNew = !existsSync(path);
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode = WAL");

  const version = userVersion(db);
  if (version > migrations.length) {
    throw new Error(
      `${path} is at version ${version}, and this build of Taskmaster Tools knows up to ${migrations.length}. Use a newer Taskmaster Tools.`,
    );
  }
  if (version < migrations.length) {
    if (!isNew) {
      const stamp = new Date().toISOString().replaceAll(":", "-");
      db.prepare("VACUUM INTO ?").run(`${path}.before-v${migrations.length}.${stamp}`);
    }
    // A migration may rebuild tables, which foreign keys would block.
    db.exec("PRAGMA foreign_keys = OFF");
    for (let v = version; v < migrations.length; v++) {
      db.exec("BEGIN");
      try {
        migrations[v](db);
        db.exec(`PRAGMA user_version = ${v + 1}`);
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    }
  }
  db.exec("PRAGMA foreign_keys = ON");
  return db;
}

function userVersion(db: DatabaseSync): number {
  return (db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version;
}

/** Version 1. It also accepts the database of the app before the rebuild and converts it. */
function createTables(db: DatabaseSync) {
  const names = (type: string) =>
    (
      db.prepare("SELECT name FROM sqlite_master WHERE type = ?").all(type) as {
        name: string;
      }[]
    ).map((row) => row.name);
  const legacy = names("table").includes("games");
  if (legacy) {
    for (const view of names("view")) db.exec(`DROP VIEW "${view}"`);
    for (const trigger of names("trigger")) db.exec(`DROP TRIGGER "${trigger}"`);
    for (const table of ["games", "players", "tasks", "scores"]) {
      db.exec(`ALTER TABLE ${table} RENAME TO legacy_${table}`);
    }
  }

  db.exec(`
    CREATE TABLE games (
      id INTEGER PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT,
      created_at TEXT NOT NULL,
      ended_at TEXT
    ) STRICT;
    CREATE TABLE players (
      id INTEGER PRIMARY KEY,
      game_id INTEGER NOT NULL REFERENCES games (id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      picture TEXT,
      created_at TEXT NOT NULL
    ) STRICT;
    CREATE TABLE tasks (
      id INTEGER PRIMARY KEY,
      game_id INTEGER NOT NULL REFERENCES games (id) ON DELETE CASCADE,
      name TEXT,
      created_at TEXT NOT NULL
    ) STRICT;
    CREATE TABLE scores (
      task_id INTEGER NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
      player_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
      score INTEGER NOT NULL,
      bonus INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (task_id, player_id)
    ) STRICT, WITHOUT ROWID;
  `);

  if (legacy) {
    copyLegacyRows(db);
    for (const table of ["legacy_scores", "legacy_tasks", "legacy_players", "legacy_games"]) {
      db.exec(`DROP TABLE ${table}`);
    }
    db.exec("DROP TABLE IF EXISTS game_actions");
  }

  db.exec(`
    CREATE INDEX players_game ON players (game_id);
    CREATE INDEX tasks_game ON tasks (game_id);
    CREATE INDEX scores_player ON scores (player_id);
  `);
}

/**
 * The old app's passwords are dropped, because it never asked for one. Its
 * stored winner and totals are dropped too. Both are worked out from the scores.
 */
function copyLegacyRows(db: DatabaseSync) {
  // The old app wrote times in two formats. This gives every time the ISO form.
  const iso = (column: string) => `strftime('%Y-%m-%dT%H:%M:%fZ', ${column})`;
  const insertGame = db.prepare(
    `INSERT INTO games (code, name, created_at, ended_at)
     SELECT ?, name, coalesce(${iso("created_at")}, ${iso("'now'")}), ${iso("ended_at")}
     FROM legacy_games WHERE id = ?`,
  );
  const insertPlayers = db.prepare(
    `INSERT INTO players (id, game_id, name, picture, created_at)
     SELECT id, ?, name, replace(image_path, '/uploads/players/', ''),
            coalesce(${iso("created_at")}, ${iso("'now'")})
     FROM legacy_players WHERE game_id = ?`,
  );
  const insertTasks = db.prepare(
    `INSERT INTO tasks (id, game_id, name, created_at)
     SELECT id, ?, name, coalesce(${iso("created_at")}, ${iso("'now'")})
     FROM legacy_tasks WHERE game_id = ?`,
  );

  const codes = new Set<string>();
  const games = db.prepare("SELECT id FROM legacy_games ORDER BY created_at, rowid").all() as {
    id: string;
  }[];
  for (const { id: legacyId } of games) {
    let code = newCode();
    while (codes.has(code)) code = newCode();
    codes.add(code);
    const id = insertGame.run(code, legacyId).lastInsertRowid;
    insertPlayers.run(id, legacyId);
    insertTasks.run(id, legacyId);
  }

  // The joins leave out scores whose task or player no longer exists.
  db.exec(`
    INSERT INTO scores (task_id, player_id, score, bonus)
    SELECT s.task_id, s.player_id, CAST(s.score AS INTEGER), CAST(coalesce(s.bonus_points, 0) AS INTEGER)
    FROM legacy_scores s
    JOIN tasks t ON t.id = s.task_id
    JOIN players p ON p.id = s.player_id
  `);
}

/** Version 2. A session is one browser that signed in as a host. */
function createSessions(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE sessions (
      -- The hash of the token in the browser's cookie.
      id TEXT PRIMARY KEY,
      -- Set by an admin sign-in. It counts while it matches the current admin password.
      admin_key TEXT,
      created_at TEXT NOT NULL
    ) STRICT, WITHOUT ROWID;
    -- The games a session may host without being the admin.
    CREATE TABLE session_games (
      session_id TEXT NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
      game_id INTEGER NOT NULL REFERENCES games (id) ON DELETE CASCADE,
      PRIMARY KEY (session_id, game_id)
    ) STRICT, WITHOUT ROWID;
  `);
}

function planTasks(db: DatabaseSync) {
  // A task can be entered before the party. It has no scores until scored_at is set.
  db.exec(`
    ALTER TABLE tasks ADD COLUMN scored_at TEXT;
    UPDATE tasks SET scored_at = created_at;
  `);
}

/** Version 4. A host can keep the totals off the scoreboard until a reveal. */
function hideScores(db: DatabaseSync) {
  db.exec("ALTER TABLE games ADD COLUMN scores_hidden INTEGER NOT NULL DEFAULT 0");
}

/** Version 5. The sounds a game plays by itself, their volume, and the stopwatch. */
function soundsAndStopwatch(db: DatabaseSync) {
  db.exec(`
    ALTER TABLE games ADD COLUMN volume INTEGER NOT NULL DEFAULT 100;
    ALTER TABLE games ADD COLUMN score_sound TEXT;
    ALTER TABLE games ADD COLUMN winner_sound TEXT;
    -- When the stopwatch was started, in milliseconds since 1970. Null while it stands still.
    ALTER TABLE games ADD COLUMN stopwatch_started_at INTEGER;
    -- What it had counted before that.
    ALTER TABLE games ADD COLUMN stopwatch_ms INTEGER NOT NULL DEFAULT 0;
  `);
}

/** Version 6. The stopwatch can count down from a time and play a sound at the end. */
function countdown(db: DatabaseSync) {
  db.exec(`
    -- The time last counted down from, which the host's form starts with.
    ALTER TABLE games ADD COLUMN countdown_ms INTEGER NOT NULL DEFAULT 60000;
    ALTER TABLE games ADD COLUMN countdown_sound TEXT;
    -- Whether the stopwatch is counting down from that time now.
    ALTER TABLE games ADD COLUMN counting_down INTEGER NOT NULL DEFAULT 0;
  `);
}
