import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

// The show's look: a background, a frame, a seal and a font. The folder may be
// missing or empty, and the scoreboard is then plain.
const FOLDER = resolve("material/theme");

const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".webmanifest": "application/manifest+json",
};

export const GET: RequestHandler = async ({ params }) => {
  const path = resolve(FOLDER, params.file);
  const type = TYPES[extname(path).toLowerCase()];
  const inFolder = path.startsWith(FOLDER + sep);
  const file = type && inFolder && (await readFile(path).catch(() => null));
  if (!file) error(404, "The theme has no such file.");
  return new Response(file, {
    headers: { "content-type": type, "cache-control": "public, max-age=86400" },
  });
};
