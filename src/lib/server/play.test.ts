import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { openDatabase } from "./db.ts";
import { createGame } from "./games.ts";
import {
  addPlayer,
  addTask,
  copyPlayers,
  deleteTask,
  players,
  removePlayer,
  saveScores,
  tasks,
  updatePlayer,
} from "./play.ts";

function setUp() {
  const db = openDatabase(join(mkdtempSync(join(tmpdir(), "tm-play-")), "test.db"));
  const game = createGame(db, "Friday");
  addPlayer(db, game.id, "Alex", "alex.webp");
  addPlayer(db, game.id, "Cami", null);
  const [alex, cami] = players(db, game.id);
  return { db, game, alex, cami };
}

test("a planned task gets its scores, and totals add points and bonus", () => {
  const { db, game, alex, cami } = setUp();
  addTask(db, game.id, "Tower");
  addTask(db, game.id, null);
  const [tower] = tasks(db, game.id);
  expect(tower).toMatchObject({ title: "Tower", scored: false, scores: [] });

  // The second planned task is scored first, so it becomes task 1.
  const untitled = tasks(db, game.id)[1];
  expect(untitled.title).toBe("Task 2");
  saveScores(db, game.id, untitled.id, [
    { playerId: alex.id, score: 5, bonus: 1 },
    { playerId: cami.id, score: 4, bonus: 0 },
  ]);
  saveScores(db, game.id, { name: "Surprise" }, [{ playerId: cami.id, score: -2, bonus: 0 }]);

  expect(tasks(db, game.id).map((task) => [task.title, task.scored])).toEqual([
    ["Task 1", true],
    ["Surprise", true],
    ["Tower", false],
  ]);
  expect(players(db, game.id).map((player) => player.total)).toEqual([6, 2]);
});

test("saving a task again replaces its scores, and deleting it removes them", () => {
  const { db, game, alex, cami } = setUp();
  saveScores(db, game.id, { name: null }, [{ playerId: alex.id, score: 5, bonus: 0 }]);
  const [task] = tasks(db, game.id);
  saveScores(db, game.id, task.id, [
    { playerId: alex.id, score: 1, bonus: 0 },
    { playerId: cami.id, score: 3, bonus: 2 },
  ]);
  expect(players(db, game.id).map((player) => player.total)).toEqual([1, 5]);
  expect(tasks(db, game.id)).toHaveLength(1);

  deleteTask(db, game.id, task.id);
  expect(players(db, game.id).map((player) => player.total)).toEqual([0, 0]);
});

test("one game cannot change another game's tasks or score its players", () => {
  const { db, game, alex } = setUp();
  const other = createGame(db, "Other");
  addPlayer(db, other.id, "Stranger", null);
  const [stranger] = players(db, other.id);
  saveScores(db, game.id, { name: "Mine" }, [{ playerId: alex.id, score: 5, bonus: 0 }]);
  const [mine] = tasks(db, game.id);

  expect(saveScores(db, other.id, mine.id, [{ playerId: stranger.id, score: 9, bonus: 0 }])).toBe(
    false,
  );
  saveScores(db, game.id, mine.id, [{ playerId: stranger.id, score: 9, bonus: 0 }]);
  deleteTask(db, other.id, mine.id);
  expect(removePlayer(db, other.id, alex.id)).toBeNull();

  expect(tasks(db, game.id)).toHaveLength(1);
  expect(players(db, game.id)).toHaveLength(2);
  expect(players(db, other.id)[0].total).toBe(0);
});

test("players are edited, removed with their scores, and copied without scores", () => {
  const { db, game, alex, cami } = setUp();
  saveScores(db, game.id, { name: null }, [
    { playerId: alex.id, score: 5, bonus: 0 },
    { playerId: cami.id, score: 4, bonus: 0 },
  ]);

  // Without a new picture the old one stays, and nothing is returned to delete.
  expect(updatePlayer(db, game.id, alex.id, "Alexander", null)).toBeNull();
  expect(updatePlayer(db, game.id, alex.id, "Alexander", "new.webp")).toBe("alex.webp");
  expect(players(db, game.id)[0]).toMatchObject({ name: "Alexander", picture: "new.webp" });

  const next = createGame(db, "Next");
  copyPlayers(db, game.id, next.id, (old) => `copy-of-${old}`);
  expect(players(db, next.id).map(({ name, picture, total }) => [name, picture, total])).toEqual([
    ["Alexander", "copy-of-new.webp", 0],
    ["Cami", null, 0],
  ]);

  expect(removePlayer(db, game.id, alex.id)).toBe("new.webp");
  expect(tasks(db, game.id)[0].scores).toEqual([{ playerId: cami.id, score: 4, bonus: 0 }]);
});
