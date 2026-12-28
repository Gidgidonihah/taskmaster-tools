import { redirect } from "@sveltejs/kit";
import { gameOf } from "#lib/server/host.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ params }) => {
  const game = gameOf(params.code);
  // One address for each game, whatever case the code was typed in.
  if (params.code !== game.code) redirect(308, `/${game.code}`);
  return { name: game.name, code: game.code, ended: game.endedAt !== null };
};
