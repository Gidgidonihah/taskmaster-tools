import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { error } from "@sveltejs/kit";
import { MATERIAL_DIR } from "$app/env/private";
import type { RequestHandler } from "./$types";

// The address is not /material, because the build would then pack the files into the app.
// The show's material: the theme (a background, a frame, a seal and a font) and
// the sounds. The folder may be missing or empty. The scoreboard is then plain and silent.
const FOLDER = resolve(MATERIAL_DIR);

const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".webmanifest": "application/manifest+json",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
};

export const GET: RequestHandler = async ({ params }) => {
  const path = resolve(FOLDER, params.file);
  const type = TYPES[extname(path).toLowerCase()];
  const inFolder = path.startsWith(FOLDER + sep);
  const file = type && inFolder && (await readFile(path).catch(() => null));
  if (!file) error(404, "There is no such file.");
  return new Response(file, {
    headers: { "content-type": type, "cache-control": "public, max-age=86400" },
  });
};
