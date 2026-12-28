import { redirect } from "@sveltejs/kit";
import { db } from "#lib/server/app.ts";
import { deleteGame, endGame, reopenGame } from "#lib/server/games.ts";
import { hostedGame, showDate } from "#lib/server/host.ts";
import { DATA_DIR } from "$app/env/private";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = (event) => {
  const game = hostedGame(event, event.params.code);
  if (event.params.code !== game.code) redirect(308, `/host/${game.code}`);
  return {
    name: game.name,
    code: game.code,
    scoreboard: `${event.url.origin}/${game.code}`,
    ended: game.endedAt && showDate(game.endedAt),
  };
};

export const actions: Actions = {
  end: (event) => {
    endGame(db(), hostedGame(event, event.params.code).id);
  },
  reopen: (event) => {
    reopenGame(db(), hostedGame(event, event.params.code).id);
  },
  delete: (event) => {
    deleteGame(db(), hostedGame(event, event.params.code).id, DATA_DIR);
    redirect(303, "/host");
  },
};
