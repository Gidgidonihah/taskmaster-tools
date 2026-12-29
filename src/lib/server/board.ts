import type { DatabaseSync } from "node:sqlite";
import type { Game } from "./games.ts";
import { players, tasks } from "./play.ts";

/** Everything the scoreboard shows. The server decides what a hidden game gives away. */
export interface Board {
  name: string;
  code: string;
  ended: boolean;
  hidden: boolean;
  /** Whether there is any sound to play. */
  sounds: boolean;
  /** Whether the show's theme is there. The board is plain without it. */
  themed: boolean;
  /** 0 to 100. */
  volume: number;
  /** The server's clock, which the stopwatch is read against. */
  now: number;
  /** With a countdown, the time it counts down from. */
  stopwatch: { startedAt: number | null; ms: number; countdown: number | null };
  /** The file to play when a countdown reaches its end. */
  finishSound: string | null;
  /** Lowest total first, as the scoreboard places them. In the order they joined while hidden. */
  players: {
    id: number;
    name: string;
    picture: string | null;
    /** Null while the scores are hidden. */
    total: number | null;
    /** Has the highest total. Several players can. */
    top: boolean;
  }[];
  /** The scored tasks with each player's points by player id. Only for an ended game. */
  tasks: { id: number; title: string; points: Record<number, number> }[];
}

export const showStopwatch = (game: Game) => ({
  startedAt: game.stopwatchStartedAt,
  ms: game.stopwatchMs,
  countdown: game.countingDown ? game.countdownMs : null,
});

export function board(
  db: DatabaseSync,
  game: Game,
  look: { sounds: boolean; themed: boolean },
): Board {
  const ended = game.endedAt !== null;
  const hidden = game.hidden && !ended;
  const people = players(db, game.id);
  const best = Math.max(...people.map((player) => player.total));
  return {
    name: game.name,
    code: game.code,
    ended,
    hidden,
    ...look,
    volume: game.volume,
    now: Date.now(),
    stopwatch: showStopwatch(game),
    finishSound: game.countingDown ? game.countdownSound : null,
    players: (hidden ? people : people.toSorted((a, b) => a.total - b.total)).map(
      ({ id, name, picture, total }) => ({
        id,
        name,
        picture: picture && `/pictures/${encodeURIComponent(picture.split("/").pop() ?? "")}`,
        total: hidden ? null : total,
        top: !hidden && total === best,
      }),
    ),
    tasks: ended
      ? tasks(db, game.id)
          .filter((task) => task.scored)
          .map(({ id, title, scores }) => ({
            id,
            title,
            points: Object.fromEntries(
              scores.map(({ playerId, score, bonus }) => [playerId, score + bonus]),
            ),
          }))
      : [],
  };
}
