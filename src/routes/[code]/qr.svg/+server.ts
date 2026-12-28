import { renderSVG } from "uqr";
import { gameOf } from "#lib/server/host.ts";
import type { RequestHandler } from "./$types";

/** A QR code that opens the game's scoreboard. */
export const GET: RequestHandler = ({ params, url }) => {
  const game = gameOf(params.code);
  return new Response(renderSVG(`${url.origin}/${game.code}`), {
    headers: { "content-type": "image/svg+xml", "cache-control": "private, max-age=3600" },
  });
};
