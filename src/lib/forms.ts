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
