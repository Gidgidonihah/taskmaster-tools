import { redirect } from "@sveltejs/kit";
import * as v from "valibot";
import { GameCode } from "#lib/forms.ts";
import { db } from "#lib/server/app.ts";
import { gameByCode } from "#lib/server/games.ts";
import { GAME_TTL_HOURS } from "$app/env/private";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ url }) => {
  const entered = url.searchParams.get("code");
  let problem: string | undefined;
  if (entered !== null) {
    const code = v.safeParse(GameCode, entered);
    if (code.success && gameByCode(db(), code.output)) redirect(303, `/${code.output}`);
    problem = code.success ? `No game has the code ${code.output}.` : code.issues[0].message;
  }
  return { entered: entered ?? "", problem, ttlHours: GAME_TTL_HOURS };
};
