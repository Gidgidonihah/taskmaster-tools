import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { board } from "./board.ts";
import { openDatabase } from "./db.ts";
import { createGame, endGame, gameByCode, setHidden } from "./games.ts";
import { addPlayer, players, saveScores } from "./play.ts";

test("the board orders players, hides totals on request, and reveals all at the end", () => {
  const db = openDatabase(join(mkdtempSync(join(tmpdir(), "tm-board-")), "test.db"));
  const { id, code } = createGame(db, "Friday");
  for (const name of ["Alex", "Cami", "Sam"]) addPlayer(db, id, name, null);
  const [alex, cami, sam] = players(db, id);
  const show = () => {
    const game = gameByCode(db, code) as NonNullable<ReturnType<typeof gameByCode>>;
    const state = board(db, game, { sounds: false, themed: false });
    return { ...state, players: state.players.map(({ name, total, top }) => [name, total, top]) };
  };

  // With equal totals everyone is on top, and the scoreboard then marks no leader.
  expect(show().players).toEqual([
    ["Alex", 0, true],
    ["Cami", 0, true],
    ["Sam", 0, true],
  ]);

  saveScores(db, id, { name: "Tower" }, [
    { playerId: alex.id, score: 3, bonus: 0 },
    { playerId: cami.id, score: 1, bonus: 2 },
    { playerId: sam.id, score: 0, bonus: 0 },
  ]);
  expect(show().players).toEqual([
    ["Sam", 0, false],
    ["Alex", 3, true],
    ["Cami", 3, true],
  ]);

  setHidden(db, id, true);
  expect(show()).toMatchObject({
    hidden: true,
    tasks: [],
    players: [
      ["Alex", null, false],
      ["Cami", null, false],
      ["Sam", null, false],
    ],
  });

  endGame(db, id);
  expect(show()).toMatchObject({
    ended: true,
    hidden: false,
    tasks: [{ title: "Tower", points: { [alex.id]: 3, [cami.id]: 3, [sam.id]: 0 } }],
    players: [
      ["Sam", 0, false],
      ["Alex", 3, true],
      ["Cami", 3, true],
    ],
  });
});
