import type { Session } from "#lib/server/sessions.ts";

declare global {
  namespace App {
    interface Locals {
      /** The signed-in browser, if the request has a valid session cookie. */
      session: Session | null;
    }
  }
}
