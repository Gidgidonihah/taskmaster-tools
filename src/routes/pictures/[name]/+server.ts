import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { error } from "@sveltejs/kit";
import { picturePath } from "#lib/server/pictures.ts";
import { DATA_DIR } from "$app/env/private";
import type { RequestHandler } from "./$types";

const TYPES: Record<string, string> = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
};

/** A player's picture. The scoreboard shows them, so no sign-in is needed. */
export const GET: RequestHandler = async ({ params }) => {
  const type = TYPES[extname(params.name).toLowerCase()];
  const file = type && (await readFile(picturePath(DATA_DIR, params.name)).catch(() => null));
  if (!file) error(404, "There is no such picture.");
  return new Response(file, {
    // A changed picture gets a new name, so a browser can keep this one.
    headers: { "content-type": type, "cache-control": "public, max-age=31536000, immutable" },
  });
};
