import { createHash, randomBytes } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { adminKey } from "./passwords.ts";

export const SESSION_DAYS = 30;

export interface Session {
  id: string;
  admin: boolean;
}

// The database holds a hash, so that a copy of it cannot be used to sign in.
const idOf = (token: string) => createHash("sha256").update(token).digest("hex");
const cutoff = (now: Date) => new Date(now.getTime() - SESSION_DAYS * 86_400_000).toISOString();

/** Creates a session. The token goes into the browser's cookie. */
export function startSession(db: DatabaseSync): { token: string; session: Session } {
  const token = randomBytes(32).toString("base64url");
  const id = idOf(token);
  db.prepare("INSERT INTO sessions (id, created_at) VALUES (?, ?)").run(
    id,
    new Date().toISOString(),
  );
  return { token, session: { id, admin: false } };
}

/** The session of a cookie's token, if it exists and has not expired. */
export function readSession(
  db: DatabaseSync,
  token: string | undefined,
  adminPassword: string | undefined,
  now = new Date(),
): Session | null {
  if (!token) return null;
  const row = db
    .prepare("SELECT id, admin_key AS adminKey FROM sessions WHERE id = ? AND created_at > ?")
    .get(idOf(token), cutoff(now)) as { id: string; adminKey: string | null } | undefined;
  if (!row) return null;
  return {
    id: row.id,
    admin: adminPassword !== undefined && row.adminKey === adminKey(adminPassword),
  };
}

export function makeAdmin(db: DatabaseSync, sessionId: string, adminPassword: string) {
  db.prepare("UPDATE sessions SET admin_key = ? WHERE id = ?").run(
    adminKey(adminPassword),
    sessionId,
  );
}

export function grantGame(db: DatabaseSync, sessionId: string, gameId: number) {
  db.prepare("INSERT OR IGNORE INTO session_games (session_id, game_id) VALUES (?, ?)").run(
    sessionId,
    gameId,
  );
}

/** The admin may host every game. Anyone else needs to have opened it with its password. */
export function mayHost(db: DatabaseSync, session: Session | null, gameId: number): boolean {
  if (!session) return false;
  if (session.admin) return true;
  return !!db
    .prepare("SELECT 1 FROM session_games WHERE session_id = ? AND game_id = ?")
    .get(session.id, gameId);
}

export function endSession(db: DatabaseSync, sessionId: string) {
  db.prepare("DELETE FROM sessions WHERE id = ?").run(sessionId);
}

export function deleteOldSessions(db: DatabaseSync, now = new Date()) {
  db.prepare("DELETE FROM sessions WHERE created_at <= ?").run(cutoff(now));
}
