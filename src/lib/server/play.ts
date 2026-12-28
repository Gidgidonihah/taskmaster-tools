import type { DatabaseSync } from "node:sqlite";
import type { Score } from "#lib/forms.ts";

export interface Player {
  id: number;
  name: string;
  /** The file name of the picture, in the uploads folder. */
  picture: string | null;
  /** Points and bonus points over every task. */
  total: number;
}

export interface Task {
  id: number;
  name: string | null;
  /** The name, or "Task 7" for a task without one. */
  title: string;
  /** False for a task that is planned and has no scores yet. */
  scored: boolean;
  scores: Score[];
}

/** A game's players, in the order they were added. */
export function players(db: DatabaseSync, gameId: number): Player[] {
  return db
    .prepare(
      `SELECT p.id, p.name, p.picture,
              COALESCE((SELECT sum(s.score + s.bonus) FROM scores s WHERE s.player_id = p.id), 0) AS total
       FROM players p WHERE p.game_id = ? ORDER BY p.id`,
    )
    .all(gameId) as unknown as Player[];
}

export function addPlayer(db: DatabaseSync, gameId: number, name: string, picture: string | null) {
  db.prepare("INSERT INTO players (game_id, name, picture, created_at) VALUES (?, ?, ?, ?)").run(
    gameId,
    name,
    picture,
    new Date().toISOString(),
  );
}

/** Changes the name, and the picture if a new one is given. Returns the replaced picture. */
export function updatePlayer(
  db: DatabaseSync,
  gameId: number,
  id: number,
  name: string,
  picture: string | null,
): string | null {
  const old = players(db, gameId).find((player) => player.id === id);
  if (!old) return null;
  db.prepare("UPDATE players SET name = ?, picture = ? WHERE id = ?").run(
    name,
    picture ?? old.picture,
    id,
  );
  return picture ? old.picture : null;
}

/** Removes a player with their scores. Returns their picture, for the caller to delete. */
export function removePlayer(db: DatabaseSync, gameId: number, id: number): string | null {
  const row = db
    .prepare("DELETE FROM players WHERE id = ? AND game_id = ? RETURNING picture")
    .get(id, gameId) as { picture: string | null } | undefined;
  return row?.picture ?? null;
}

/**
 * A game's tasks: the scored ones in the order they were scored, then the
 * planned ones in the order they were entered. A task's number is its place
 * in this list.
 */
export function tasks(db: DatabaseSync, gameId: number): Task[] {
  const rows = db
    .prepare(
      `SELECT id, name, scored_at IS NOT NULL AS scored FROM tasks
       WHERE game_id = ? ORDER BY scored_at IS NULL, scored_at, id`,
    )
    .all(gameId) as { id: number; name: string | null; scored: number }[];
  const scores = db
    .prepare(
      `SELECT s.task_id AS taskId, s.player_id AS playerId, s.score, s.bonus
       FROM scores s JOIN tasks t ON t.id = s.task_id WHERE t.game_id = ?`,
    )
    .all(gameId) as unknown as (Score & { taskId: number })[];
  return rows.map((row, index) => ({
    id: row.id,
    name: row.name,
    title: row.name ?? `Task ${index + 1}`,
    scored: row.scored === 1,
    scores: scores
      .filter((score) => score.taskId === row.id)
      .map(({ playerId, score, bonus }) => ({ playerId, score, bonus })),
  }));
}

/** Adds a planned task. */
export function addTask(db: DatabaseSync, gameId: number, name: string | null) {
  db.prepare("INSERT INTO tasks (game_id, name, created_at) VALUES (?, ?, ?)").run(
    gameId,
    name,
    new Date().toISOString(),
  );
}

export function renameTask(db: DatabaseSync, gameId: number, id: number, name: string | null) {
  db.prepare("UPDATE tasks SET name = ? WHERE id = ? AND game_id = ?").run(name, id, gameId);
}

/** Deletes a task with its scores. */
export function deleteTask(db: DatabaseSync, gameId: number, id: number) {
  db.prepare("DELETE FROM tasks WHERE id = ? AND game_id = ?").run(id, gameId);
}

/**
 * Saves the scores of one task and replaces any it had. The task is a planned
 * or scored one by id, or a new one by name. Returns false for a task that is
 * not in the game.
 */
export function saveScores(
  db: DatabaseSync,
  gameId: number,
  task: number | { name: string | null },
  scores: Score[],
): boolean {
  const now = new Date().toISOString();
  db.exec("BEGIN");
  try {
    let taskId: number;
    if (typeof task === "number") {
      taskId = task;
      const found = db
        .prepare("UPDATE tasks SET scored_at = COALESCE(scored_at, ?) WHERE id = ? AND game_id = ?")
        .run(now, taskId, gameId);
      if (found.changes === 0) {
        db.exec("ROLLBACK");
        return false;
      }
    } else {
      const added = db
        .prepare("INSERT INTO tasks (game_id, name, created_at, scored_at) VALUES (?, ?, ?, ?)")
        .run(gameId, task.name, now, now);
      taskId = Number(added.lastInsertRowid);
    }
    db.prepare("DELETE FROM scores WHERE task_id = ?").run(taskId);
    // The SELECT keeps a player of another game out.
    const insert = db.prepare(
      `INSERT INTO scores (task_id, player_id, score, bonus)
       SELECT ?, id, ?, ? FROM players WHERE id = ? AND game_id = ?`,
    );
    for (const { playerId, score, bonus } of scores) {
      insert.run(taskId, score, bonus, playerId, gameId);
    }
    db.exec("COMMIT");
    return true;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

/** Copies the players of one game to another, without scores. Returns old and new picture names. */
export function copyPlayers(
  db: DatabaseSync,
  fromGameId: number,
  toGameId: number,
  newPicture: (old: string) => string,
) {
  for (const player of players(db, fromGameId)) {
    addPlayer(db, toGameId, player.name, player.picture && newPicture(player.picture));
  }
}
