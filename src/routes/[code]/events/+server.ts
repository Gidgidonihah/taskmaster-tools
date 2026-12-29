import { db, look } from "#lib/server/app.ts";
import { board } from "#lib/server/board.ts";
import { gameByCode } from "#lib/server/games.ts";
import { gameOf } from "#lib/server/host.ts";
import { watch } from "#lib/server/live.ts";
import type { RequestHandler } from "./$types";

// Proxies drop a connection that stays silent, so a comment goes out this often.
const BEAT_MS = 25_000;

/**
 * The game as a stream of server-sent events. Each event is the whole board,
 * so a scoreboard that connects again is up to date with the first one. A
 * deleted game is sent as null.
 */
export const GET: RequestHandler = ({ params }) => {
  const { code } = gameOf(params.code);
  const encoder = new TextEncoder();
  let stop = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const write = (text: string) => {
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          // The browser is gone.
          stop();
        }
      };
      const send = () => {
        const game = gameByCode(db(), code);
        write(`data: ${JSON.stringify(game ? board(db(), game, look()) : null)}\n\n`);
      };
      const beat = setInterval(() => write(": beat\n\n"), BEAT_MS);
      const unwatch = watch(code, {
        send,
        tell: (event, data) => write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
        close: () => {
          stop();
          controller.close();
        },
      });
      stop = () => {
        clearInterval(beat);
        unwatch();
      };
      send();
    },
    cancel: () => stop(),
  });
  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-store",
      // Tells nginx not to hold the events back.
      "x-accel-buffering": "no",
    },
  });
};
