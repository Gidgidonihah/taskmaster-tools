import { error, fail, redirect } from "@sveltejs/kit";
import * as v from "valibot";
import { fields, GameCode, GameName, GamePassword, messages } from "#lib/forms.ts";
import { db } from "#lib/server/app.ts";
import {
  allGames,
  createGame,
  gameByCode,
  gamePasswordMatches,
  sessionGames,
} from "#lib/server/games.ts";
import {
  ensureSession,
  forgetSession,
  newGames,
  showDate,
  wrongPasswords,
} from "#lib/server/host.ts";
import { sameText } from "#lib/server/passwords.ts";
import { copyPicture } from "#lib/server/pictures.ts";
import { copyPlayers } from "#lib/server/play.ts";
import { grantGame, makeAdmin, mayHost } from "#lib/server/sessions.ts";
import { ADMIN_PASSWORD, DATA_DIR } from "$app/env/private";
import type { Actions, PageServerLoad } from "./$types";

type FormName = "admin" | "open" | "create";

// What a refused form gets back: which form, what is wrong, and what to keep in its fields.
const refuse = (
  status: number,
  form: FormName,
  problems: Record<string, string>,
  values: Record<string, string> = {},
) => fail(status, { form, problems, values });

const tooMany = (form: FormName) =>
  refuse(429, form, { form: "There were too many attempts. Wait a while and try again." });

export const load: PageServerLoad = ({ locals, url }) => {
  const session = locals.session;
  const adminOnly = ADMIN_PASSWORD !== undefined;
  const admin = session?.admin ?? false;
  const games = admin ? allGames(db()) : session ? sessionGames(db(), session.id) : [];
  return {
    adminOnly,
    admin,
    signedIn: session !== null,
    canCreate: !adminOnly || admin,
    code: url.searchParams.get("code") ?? "",
    games: games.map((game) => ({
      code: game.code,
      name: game.name,
      players: game.players,
      created: showDate(game.createdAt),
      ended: game.endedAt !== null,
    })),
  };
};

export const actions: Actions = {
  admin: async (event) => {
    if (ADMIN_PASSWORD === undefined) error(404, "This server has no admin.");
    const address = event.getClientAddress();
    if (wrongPasswords.blocked(address)) return tooMany("admin");
    const { password = "" } = fields(await event.request.formData());
    if (!sameText(password, ADMIN_PASSWORD)) {
      wrongPasswords.record(address);
      return refuse(400, "admin", { password: "That is not the admin password." });
    }
    makeAdmin(db(), ensureSession(event).id, ADMIN_PASSWORD);
    redirect(303, "/host");
  },

  open: async (event) => {
    const address = event.getClientAddress();
    if (wrongPasswords.blocked(address)) return tooMany("open");
    const input = fields(await event.request.formData());
    const code = v.safeParse(GameCode, input.code);
    const game = code.success ? gameByCode(db(), code.output) : undefined;
    // One message for a wrong code and a wrong password, so that codes cannot be probed.
    if (!game || !gamePasswordMatches(db(), game.id, input.password ?? "")) {
      wrongPasswords.record(address);
      return refuse(
        400,
        "open",
        { password: "That code and password do not match a game." },
        { code: input.code ?? "" },
      );
    }
    grantGame(db(), ensureSession(event).id, game.id);
    redirect(303, `/host/${game.code}`);
  },

  create: async (event) => {
    const adminOnly = ADMIN_PASSWORD !== undefined;
    if (adminOnly && !event.locals.session?.admin) {
      error(403, "Only the admin can create games on this server.");
    }
    const address = event.getClientAddress();
    if (!adminOnly && newGames.blocked(address)) return tooMany("create");

    const input = fields(await event.request.formData());
    // The admin can host a game without a password. Anyone else needs one to come back.
    const schema = v.object({
      name: GameName,
      password: adminOnly ? v.optional(GamePassword) : GamePassword,
    });
    const parsed = v.safeParse(schema, { name: input.name, password: input.password || undefined });
    if (!parsed.success) {
      return refuse(400, "create", messages(parsed.issues), { name: input.name ?? "" });
    }
    // Players can come from another game that this device may host.
    const from = v.safeParse(GameCode, input.from);
    const source = from.success ? gameByCode(db(), from.output) : undefined;
    const game = createGame(db(), parsed.output.name, parsed.output.password);
    newGames.record(address);
    const session = ensureSession(event);
    grantGame(db(), session.id, game.id);
    if (source && mayHost(db(), session, source.id)) {
      copyPlayers(db(), source.id, game.id, (picture) => copyPicture(DATA_DIR, picture));
    }
    redirect(303, `/host/${game.code}`);
  },

  signOut: (event) => {
    forgetSession(event);
    redirect(303, "/host");
  },
};
