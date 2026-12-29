import type { DatabaseSync } from "node:sqlite";
import { newCode } from "./db.ts";
import { hashPassword, verifyPassword } from "./passwords.ts";
import { removePicture } from "./pictures.ts";

export interface Game {
  id: number;
  code: string;
  name: string;
  hasPassword: boolean;
  createdAt: string;
  endedAt: string | null;
  /** The scoreboard shows no totals and no order. An ended game shows them anyway. */
  hidden: boolean;
  /** 0 to 100. */
  volume: number;
  /** The file played when scores are saved, and when the game ends. */
  scoreSound: string | null;
  winnerSound: string | null;
  /** When the stopwatch was started, in milliseconds since 1970. Null while it stands still. */
  stopwatchStartedAt: number | null;
  /** What the stopwatch had counted before that. */
  stopwatchMs: number;
  /** The time last counted down from, and the sound for its end. */
  countdownMs: number;
  countdownSound: string | null;
  /** Whether the stopwatch is counting down from that time now. */
  countingDown: boolean;
  players: number;
}

const SELECT = `
  SELECT g.id, g.code, g.name, g.password_hash IS NOT NULL AS hasPassword,
         g.created_at AS createdAt, g.ended_at AS endedAt, g.scores_hidden AS hidden,
         g.volume, g.score_sound AS scoreSound, g.winner_sound AS winnerSound,
         g.stopwatch_started_at AS stopwatchStartedAt, g.stopwatch_ms AS stopwatchMs,
         g.countdown_ms AS countdownMs, g.countdown_sound AS countdownSound,
         g.counting_down AS countingDown,
         (SELECT count(*) FROM players p WHERE p.game_id = g.id) AS players
  FROM games g`;

type Row = Omit<Game, "hasPassword" | "hidden" | "countingDown"> & {
  hasPassword: number;
  hidden: number;
  countingDown: number;
};
const toGame = (row: Row): Game => ({
  ...row,
  hasPassword: row.hasPassword === 1,
  hidden: row.hidden === 1,
  countingDown: row.countingDown === 1,
});
const toGames = (rows: unknown[]) => (rows as Row[]).map(toGame);

export function createGame(db: DatabaseSync, name: string, password?: string): Game {
  const taken = db.prepare("SELECT 1 FROM games WHERE code = ?");
  let code = newCode();
  while (taken.get(code)) code = newCode();
  db.prepare("INSERT INTO games (code, name, password_hash, created_at) VALUES (?, ?, ?, ?)").run(
    code,
    name,
    password ? hashPassword(password) : null,
    new Date().toISOString(),
  );
  return gameByCode(db, code) as Game;
}

export function gameByCode(db: DatabaseSync, code: string): Game | undefined {
  const row = db.prepare(`${SELECT} WHERE g.code = ?`).get(code) as Row | undefined;
  return row && toGame(row);
}

/** Every game, newest first. For the admin only. */
export function allGames(db: DatabaseSync): Game[] {
  return toGames(db.prepare(`${SELECT} ORDER BY g.created_at DESC, g.id DESC`).all());
}

/** The games a session was given access to, newest first. */
export function sessionGames(db: DatabaseSync, sessionId: string): Game[] {
  return toGames(
    db
      .prepare(
        `${SELECT} JOIN session_games sg ON sg.game_id = g.id
         WHERE sg.session_id = ? ORDER BY g.created_at DESC, g.id DESC`,
      )
      .all(sessionId),
  );
}

/** A game without a password matches nothing, so only the admin can host it. */
export function gamePasswordMatches(db: DatabaseSync, gameId: number, password: string): boolean {
  const row = db.prepare("SELECT password_hash AS hash FROM games WHERE id = ?").get(gameId) as
    | { hash: string | null }
    | undefined;
  return !!row?.hash && verifyPassword(password, row.hash);
}

/** Ending keeps everything. The game becomes read-only until it is reopened. */
export function endGame(db: DatabaseSync, gameId: number) {
  db.prepare("UPDATE games SET ended_at = ? WHERE id = ? AND ended_at IS NULL").run(
    new Date().toISOString(),
    gameId,
  );
}

export function reopenGame(db: DatabaseSync, gameId: number) {
  db.prepare("UPDATE games SET ended_at = NULL WHERE id = ?").run(gameId);
}

export function setHidden(db: DatabaseSync, gameId: number, hidden: boolean) {
  db.prepare("UPDATE games SET scores_hidden = ? WHERE id = ?").run(hidden ? 1 : 0, gameId);
}

export function setVolume(db: DatabaseSync, gameId: number, volume: number) {
  db.prepare("UPDATE games SET volume = ? WHERE id = ?").run(volume, gameId);
}

export function setSounds(
  db: DatabaseSync,
  gameId: number,
  scoreSound: string | null,
  winnerSound: string | null,
) {
  db.prepare("UPDATE games SET score_sound = ?, winner_sound = ? WHERE id = ?").run(
    scoreSound,
    winnerSound,
    gameId,
  );
}

/** Starting a running stopwatch and stopping a still one change nothing. */
export function stopwatch(
  db: DatabaseSync,
  gameId: number,
  action: "start" | "stop" | "reset",
  now = Date.now(),
) {
  if (action === "start") {
    db.prepare(
      "UPDATE games SET stopwatch_started_at = ? WHERE id = ? AND stopwatch_started_at IS NULL",
    ).run(now, gameId);
  } else if (action === "stop") {
    db.prepare(
      `UPDATE games SET stopwatch_ms = stopwatch_ms + ? - stopwatch_started_at,
       stopwatch_started_at = NULL WHERE id = ? AND stopwatch_started_at IS NOT NULL`,
    ).run(now, gameId);
  } else {
    db.prepare(
      "UPDATE games SET stopwatch_ms = 0, stopwatch_started_at = NULL, counting_down = 0 WHERE id = ?",
    ).run(gameId);
  }
}

/** Starts the stopwatch from zero as a countdown. The sound plays when it reaches the end. */
export function startCountdown(
  db: DatabaseSync,
  gameId: number,
  ms: number,
  sound: string | null,
  now = Date.now(),
) {
  db.prepare(
    `UPDATE games SET stopwatch_ms = 0, stopwatch_started_at = ?, counting_down = 1,
     countdown_ms = ?, countdown_sound = ? WHERE id = ?`,
  ).run(now, ms, sound, gameId);
}

/** Deletes a game with its players, tasks, scores and picture files. */
export function deleteGame(db: DatabaseSync, gameId: number, dataDir: string) {
  const pictures = db
    .prepare("SELECT picture FROM players WHERE game_id = ? AND picture IS NOT NULL")
    .all(gameId) as { picture: string }[];
  db.prepare("DELETE FROM games WHERE id = ?").run(gameId);
  for (const { picture } of pictures) removePicture(dataDir, picture);
}

/** Deletes the games created more than the given hours ago. Returns how many. */
export function deleteOldGames(
  db: DatabaseSync,
  hours: number,
  dataDir: string,
  now = new Date(),
): number {
  const cutoff = new Date(now.getTime() - hours * 3_600_000).toISOString();
  const old = db.prepare("SELECT id FROM games WHERE created_at < ?").all(cutoff) as {
    id: number;
  }[];
  for (const { id } of old) deleteGame(db, id, dataDir);
  return old.length;
}
