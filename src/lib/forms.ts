import * as v from "valibot";

// One schema for each field that a person types. The server checks every form with these.

export const GameName = v.pipe(
  v.string("Give the game a name."),
  v.trim(),
  v.minLength(1, "Give the game a name."),
  v.maxLength(60, "A game's name can have 60 characters at most."),
);

export const GamePassword = v.pipe(
  v.string("A password needs at least 6 characters."),
  v.minLength(6, "A password needs at least 6 characters."),
  v.maxLength(200, "A password can have 200 characters at most."),
);

export const GameCode = v.pipe(
  v.string("A game code is 4 letters."),
  v.trim(),
  v.toUpperCase(),
  v.regex(/^[A-HJ-NP-Z]{4}$/, "A game code is 4 letters."),
);

/** The fields of a submitted form as text. A file field counts as missing. */
export function fields(data: FormData): Record<string, string> {
  const entries = [...data].filter(
    (entry): entry is [string, string] => typeof entry[1] === "string",
  );
  return Object.fromEntries(entries);
}

/** The first message for each field that is wrong. */
export function messages(issues: [v.BaseIssue<unknown>, ...v.BaseIssue<unknown>[]]) {
  const nested = v.flatten(issues).nested ?? {};
  return Object.fromEntries(
    Object.entries(nested).map(([field, list]) => [field, list?.[0] ?? "This is not valid."]),
  ) as Record<string, string>;
}

export const PlayerName = v.pipe(
  v.string("Give the player a name."),
  v.trim(),
  v.minLength(1, "Give the player a name."),
  v.maxLength(40, "A player's name can have 40 characters at most."),
);

/** Empty is allowed: a task without a name is shown as "Task 7". */
export const TaskName = v.pipe(
  v.string("A task's name can have 80 characters at most."),
  v.trim(),
  v.maxLength(80, "A task's name can have 80 characters at most."),
);

export interface Score {
  playerId: number;
  score: number;
  bonus: number;
}

const WHOLE = /^-?\d{1,3}$/;

/**
 * Reads the score form: for each player a number button (points-ID), a typed
 * number that wins over the button (other-ID), and bonus points (bonus-ID).
 */
export function readScores(input: Record<string, string>, players: { id: number; name: string }[]) {
  const problems: Record<string, string> = {};
  const scores: Score[] = [];
  for (const { id, name } of players) {
    const points = (input[`other-${id}`] ?? "").trim() || input[`points-${id}`];
    const bonus = (input[`bonus-${id}`] ?? "").trim() || "0";
    if (points === undefined) problems[`points-${id}`] = `Give ${name} a score.`;
    else if (!WHOLE.test(points) || !WHOLE.test(bonus)) {
      problems[`points-${id}`] = `The numbers for ${name} have to be whole, and 999 at most.`;
    } else scores.push({ playerId: id, score: Number(points), bonus: Number(bonus) });
  }
  return { scores, problems };
}
