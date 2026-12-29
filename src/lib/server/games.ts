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
  players: number;
}

const SELECT = `
  SELECT g.id, g.code, g.name, g.password_hash IS NOT NULL AS hasPassword,
         g.created_at AS createdAt, g.ended_at AS endedAt, g.scores_hidden AS hidden,
         (SELECT count(*) FROM players p WHERE p.game_id = g.id) AS players
  FROM games g`;

type Row = Omit<Game, "hasPassword" | "hidden"> & { hasPassword: number; hidden: number };
const toGame = (row: Row): Game => ({
  ...row,
  hasPassword: row.hasPassword === 1,
  hidden: row.hidden === 1,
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
