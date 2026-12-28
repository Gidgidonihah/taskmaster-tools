import { db } from "#lib/server/app.ts";
import { building } from "$app/env";

// Open the database when the server starts, so that a database that cannot
// be opened or upgraded stops the start. Without this the first request fails.
export function init() {
  if (!building) db();
}
