import { redirect } from "@sveltejs/kit";
import { db, look } from "#lib/server/app.ts";
import { board } from "#lib/server/board.ts";
import { gameOf } from "#lib/server/host.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ params, url }) => {
  const game = gameOf(params.code);
  // One address for each game, whatever case the code was typed in.
  if (params.code !== game.code) redirect(308, `/${game.code}`);
  return { board: board(db(), game, look()), link: `${url.origin}/${game.code}` };
};
