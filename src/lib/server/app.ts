import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { DATA_DIR } from "$app/env/private";
import { openDatabase } from "./db.ts";

let database: DatabaseSync | undefined;

/** The database, opened on first use. */
export function db(): DatabaseSync {
  database ??= openDatabase(join(DATA_DIR, "db", "tm-tools.db"));
  return database;
}
