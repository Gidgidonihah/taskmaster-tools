import * as v from "valibot";
import { expect, test } from "vitest";
import { fields, GameCode, GameName, GamePassword, messages, readScores } from "./forms.ts";

test("a game's name is trimmed and has 1 to 60 characters", () => {
  expect(v.parse(GameName, "  Friday  ")).toBe("Friday");
  expect(v.safeParse(GameName, "   ").success).toBe(false);
  expect(v.safeParse(GameName, "x".repeat(61)).success).toBe(false);
  expect(v.safeParse(GameName, undefined).success).toBe(false);
});

test("a game's password has 6 to 200 characters and keeps its spaces", () => {
  expect(v.parse(GamePassword, " six6  ")).toBe(" six6  ");
  expect(v.safeParse(GamePassword, "five5").success).toBe(false);
  expect(v.safeParse(GamePassword, "x".repeat(201)).success).toBe(false);
});

test("a game code is 4 letters, in any case, without I or O", () => {
  expect(v.parse(GameCode, " kxqp ")).toBe("KXQP");
  for (const wrong of ["KXQ", "KXQPA", "KXQ1", "KIQP", "KOQP", "<b>"]) {
    expect(v.safeParse(GameCode, wrong).success).toBe(false);
  }
});

test("each wrong field gets its first message", () => {
  const result = v.safeParse(v.object({ name: GameName, password: GamePassword }), {
    name: "",
    password: "x",
  });
  expect(result.success).toBe(false);
  if (!result.success) {
    expect(messages(result.issues)).toEqual({
      name: "Give the game a name.",
      password: "A password needs at least 6 characters.",
    });
  }
});

test("a file in a form counts as a missing field", () => {
  const data = new FormData();
  data.set("name", "Friday");
  data.set("upload", new Blob(["x"]), "x.txt");
  expect(fields(data)).toEqual({ name: "Friday" });
});

test("the score form gives each player points and a bonus", () => {
  const players = [
    { id: 1, name: "Alex" },
    { id: 2, name: "Cami" },
    { id: 3, name: "Sam" },
  ];
  const { scores, problems } = readScores(
    { "points-1": "5", "points-2": "3", "other-2": " -2 ", "bonus-2": "1", "other-3": "12" },
    players,
  );
  expect(problems).toEqual({});
  expect(scores).toEqual([
    { playerId: 1, score: 5, bonus: 0 },
    // A typed number wins over the button.
    { playerId: 2, score: -2, bonus: 1 },
    { playerId: 3, score: 12, bonus: 0 },
  ]);
});

test("the score form names each player without a usable score", () => {
  const players = [
    { id: 1, name: "Alex" },
    { id: 2, name: "Cami" },
    { id: 3, name: "Sam" },
  ];
  const { scores, problems } = readScores(
    { "points-2": "4", "bonus-2": "half", "other-3": "1000" },
    players,
  );
  expect(scores).toEqual([]);
  expect(Object.keys(problems)).toEqual(["points-1", "points-2", "points-3"]);
  expect(problems["points-1"]).toBe("Give Alex a score.");
});
