import { error, fail } from "@sveltejs/kit";
import * as v from "valibot";
import { PlayerName } from "#lib/forms.ts";
import { db } from "#lib/server/app.ts";
import {
  done,
  openGame,
  PICTURE_PROBLEM,
  showPlayer,
  uploadedPicture,
  uploadsOn,
} from "#lib/server/host.ts";
import { removePicture } from "#lib/server/pictures.ts";
import { players, updatePlayer } from "#lib/server/play.ts";
import { DATA_DIR } from "$app/env/private";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = (event) => {
  const game = openGame(event, event.params.code);
  const player = players(db(), game.id).find(({ id }) => id === Number(event.params.id));
  if (!player) error(404, "This game has no such player.");
  return { player: showPlayer(player), uploads: uploadsOn() };
};

export const actions: Actions = {
  default: async (event) => {
    const game = openGame(event, event.params.code);
    const data = await event.request.formData();
    const name = v.safeParse(PlayerName, data.get("name"));
    const values = { name: String(data.get("name") ?? "") };
    if (!name.success) return fail(400, { problems: { name: name.issues[0].message }, values });
    let picture: string | null;
    try {
      picture = await uploadedPicture(data);
    } catch {
      return fail(400, { problems: { picture: PICTURE_PROBLEM }, values });
    }
    const replaced = updatePlayer(db(), game.id, Number(event.params.id), name.output, picture);
    removePicture(DATA_DIR, replaced);
    done(game.code, "player-changed", "/setup");
  },
};
