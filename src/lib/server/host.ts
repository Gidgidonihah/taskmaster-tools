import { error, type RequestEvent, redirect } from "@sveltejs/kit";
import * as v from "valibot";
import { GameCode } from "#lib/forms.ts";
import { ADMIN_PASSWORD, DATA_DIR, UPLOADS } from "$app/env/private";
import { db } from "./app.ts";
import { endGame, type Game, gameByCode, reopenGame } from "./games.ts";
import { createLimiter } from "./limiter.ts";
import { tell } from "./live.ts";
import { savePicture } from "./pictures.ts";
import type { Player } from "./play.ts";
import {
  endSession,
  mayHost,
  readSession,
  SESSION_DAYS,
  type Session,
  startSession,
} from "./sessions.ts";

const COOKIE = "tm_session";

// For each address: 10 wrong passwords in 15 minutes, and 10 new games in an hour.
export const wrongPasswords = createLimiter(10, 15 * 60_000);
export const newGames = createLimiter(10, 60 * 60_000);

export function currentSession(event: RequestEvent): Session | null {
  return readSession(db(), event.cookies.get(COOKIE), ADMIN_PASSWORD);
}

/** The request's session. Creates one, with its cookie, if there is none. */
export function ensureSession(event: RequestEvent): Session {
  if (event.locals.session) return event.locals.session;
  const { token, session } = startSession(db());
  event.cookies.set(COOKIE, token, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    // A party on a home network often has no https.
    secure: event.url.protocol === "https:",
    maxAge: SESSION_DAYS * 86_400,
  });
  event.locals.session = session;
  return session;
}

export function forgetSession(event: RequestEvent) {
  if (event.locals.session) endSession(db(), event.locals.session.id);
  event.cookies.delete(COOKIE, { path: "/" });
  event.locals.session = null;
}

/** The game with a code from a link. Answers "not found" if there is none. */
export function gameOf(code: string): Game {
  const parsed = v.safeParse(GameCode, code);
  const game = parsed.success ? gameByCode(db(), parsed.output) : undefined;
  if (!game) error(404, "No game has that code.");
  return game;
}

/** The same, for a host. Sends anyone who may not host the game to the sign-in page. */
export function hostedGame(event: RequestEvent, code: string): Game {
  const game = gameOf(code);
  if (!mayHost(db(), event.locals.session, game.id)) redirect(303, `/host?code=${game.code}`);
  return game;
}

/** A date as the host pages show it, in the server's time zone. */
export function showDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en", { dateStyle: "medium" });
}

/** The same, for a change to the game. An ended game refuses every change. */
export function openGame(event: RequestEvent, code: string): Game {
  const game = hostedGame(event, code);
  if (game.endedAt) error(409, "This game has ended. Reopen it to change it.");
  return game;
}

/** Goes back to a page of the game after a change, with a word for the message to show. */
export function done(code: string, did: string, page = ""): never {
  redirect(303, `/host/${code}${page}?did=${did}`);
}

/** Plays a file of the sounds folder on every scoreboard of the game. */
export function playSound(code: string, file: string | null) {
  if (file) tell(code, "sound", { file });
}

type GameEvent = RequestEvent<{ code: string }>;

/** Ending and reopening, for each page that offers them. Both come back to that page. */
export const lifeActions = {
  end: (event: GameEvent) => {
    const game = hostedGame(event, event.params.code);
    endGame(db(), game.id);
    if (!game.endedAt) playSound(game.code, game.winnerSound);
    redirect(303, `${event.url.pathname}?did=ended`);
  },
  reopen: (event: GameEvent) => {
    const game = hostedGame(event, event.params.code);
    reopenGame(db(), game.id);
    redirect(303, `${event.url.pathname}?did=reopened`);
  },
};

export const uploadsOn = () => UPLOADS;

// ponytail: a larger photo than this is refused. Phones stay under it today.
const MAX_PICTURE_BYTES = 15_000_000;

/**
 * The picture in a submitted form, stored. Null without one, or with uploads
 * off. Throws for a file that is too large or not a picture.
 */
export async function uploadedPicture(data: FormData): Promise<string | null> {
  const file = data.get("picture");
  if (!uploadsOn() || !(file instanceof File) || file.size === 0) return null;
  if (file.size > MAX_PICTURE_BYTES) throw new Error("too large");
  return savePicture(file, DATA_DIR);
}

export const PICTURE_PROBLEM = "That file is not a picture this server can read.";

/** A player as the pages show them. */
export const showPlayer = ({ id, name, picture, total }: Player) => ({
  id,
  name,
  total,
  picture: picture && `/pictures/${encodeURIComponent(picture.split("/").pop() ?? "")}`,
});
