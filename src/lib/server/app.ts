import { existsSync } from "node:fs";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { DATA_DIR, MATERIAL_DIR } from "$app/env/private";
import { openDatabase } from "./db.ts";
import { soundFiles } from "./sounds.ts";

let database: DatabaseSync | undefined;

/** The database, opened on first use. */
export function db(): DatabaseSync {
  database ??= openDatabase(join(DATA_DIR, "db", "tm-tools.db"));
  return database;
}

/** The audio files of the material folder's sounds. */
export const sounds = () => soundFiles(join(MATERIAL_DIR, "sounds"));

/** The file if the sounds have it, and null otherwise. */
export const knownSound = (file: string | undefined) =>
  file && sounds().includes(file) ? file : null;

/** What the material folder gives a scoreboard. The frame stands for the whole theme. */
export const look = () => ({
  sounds: sounds().length > 0,
  themed: existsSync(join(MATERIAL_DIR, "theme", "frame.png")),
});
