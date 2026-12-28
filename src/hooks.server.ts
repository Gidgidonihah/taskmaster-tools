import type { Handle } from "@sveltejs/kit/hooks";
import { db } from "#lib/server/app.ts";
import { deleteOldGames } from "#lib/server/games.ts";
import { currentSession } from "#lib/server/host.ts";
import { deleteOldSessions } from "#lib/server/sessions.ts";
import { building } from "$app/env";
import { DATA_DIR, GAME_TTL_HOURS } from "$app/env/private";

const TIDY_EVERY_MS = 10 * 60_000;

// Open the database when the server starts, so that a database that cannot
// be opened or upgraded stops the start. Without this the first request fails.
export function init() {
  if (building) return;
  const tidy = () => {
    deleteOldSessions(db());
    if (GAME_TTL_HOURS) deleteOldGames(db(), GAME_TTL_HOURS, DATA_DIR);
  };
  tidy();
  setInterval(tidy, TIDY_EVERY_MS).unref();
}

export const handle: Handle = async ({ event, resolve }) => {
  event.locals.session = currentSession(event);
  const response = await resolve(event);
  response.headers.set("x-content-type-options", "nosniff");
  response.headers.set("referrer-policy", "same-origin");
  return response;
};
