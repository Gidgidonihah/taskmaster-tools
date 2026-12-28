import { error, type RequestEvent, redirect } from "@sveltejs/kit";
import * as v from "valibot";
import { GameCode } from "#lib/forms.ts";
import { ADMIN_PASSWORD } from "$app/env/private";
import { db } from "./app.ts";
import { type Game, gameByCode } from "./games.ts";
import { createLimiter } from "./limiter.ts";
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
