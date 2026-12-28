import { error, fail } from "@sveltejs/kit";
import * as v from "valibot";
import { fields, readScores, TaskName } from "#lib/forms.ts";
import { db } from "#lib/server/app.ts";
import { done, openGame, showPlayer } from "#lib/server/host.ts";
import { players, renameTask, saveScores, tasks } from "#lib/server/play.ts";
import type { Actions, PageServerLoad } from "./$types";

function taskOf(gameId: number, id: string) {
  const task = tasks(db(), gameId).find((candidate) => candidate.id === Number(id));
  if (!task) error(404, "This game has no such task.");
  return task;
}

export const load: PageServerLoad = (event) => {
  const game = openGame(event, event.params.code);
  const task = taskOf(game.id, event.params.id);
  // The fields of the score form, filled with the scores the task has.
  const values: Record<string, string> = {};
  for (const { playerId, score, bonus } of task.scores) {
    values[score >= 0 && score <= 5 ? `points-${playerId}` : `other-${playerId}`] = String(score);
    if (bonus !== 0) values[`bonus-${playerId}`] = String(bonus);
  }
  return {
    task: { title: task.title, name: task.name ?? "", scored: task.scored },
    players: players(db(), game.id).map(showPlayer),
    values,
  };
};

export const actions: Actions = {
  default: async (event) => {
    const game = openGame(event, event.params.code);
    const task = taskOf(game.id, event.params.id);
    const input = fields(await event.request.formData());
    const name = v.safeParse(TaskName, input.name ?? "");
    const { scores, problems } = task.scored
      ? readScores(input, players(db(), game.id))
      : { scores: [], problems: {} as Record<string, string> };
    if (!name.success) problems.name = name.issues[0].message;
    if (!name.success || Object.keys(problems).length > 0) {
      return fail(400, { problems, values: input });
    }
    renameTask(db(), game.id, task.id, name.output || null);
    if (!task.scored) done(game.code, "task-renamed", "/setup");
    saveScores(db(), game.id, task.id, scores);
    done(game.code, "scores-changed");
  },
};
