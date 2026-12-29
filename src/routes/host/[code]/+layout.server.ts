import { hostedGame, showDate } from "#lib/server/host.ts";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = (event) => {
  const game = hostedGame(event, event.params.code);
  return {
    name: game.name,
    code: game.code,
    scoreboard: `${event.url.host}/${game.code}`,
    ended: game.endedAt && showDate(game.endedAt),
    hidden: game.hidden,
  };
};
