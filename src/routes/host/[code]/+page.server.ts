import { fail, redirect } from "@sveltejs/kit";
import * as v from "valibot";
import { fields, readScores, TaskName } from "#lib/forms.ts";
import { db } from "#lib/server/app.ts";
import { showStopwatch } from "#lib/server/board.ts";
import { setHidden, setVolume, startCountdown, stopwatch } from "#lib/server/games.ts";
import {
  done,
  hostedGame,
  lifeActions,
  openGame,
  playSound,
  showPlayer,
} from "#lib/server/host.ts";
import { tell } from "#lib/server/live.ts";
import { deleteTask, players, saveScores, tasks } from "#lib/server/play.ts";
import { knownSound, soundFiles, soundLabel } from "#lib/server/sounds.ts";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = (event) => {
  const game = hostedGame(event, event.params.code);
  if (event.params.code !== game.code) redirect(308, `/host/${game.code}`);
  const people = players(db(), game.id).map(showPlayer);
  const all = tasks(db(), game.id);
  const scored = all.filter((task) => task.scored);
  return {
    sounds: soundFiles().map((file) => ({ file, label: soundLabel(file) })),
    volume: game.volume,
    // The server's clock, which the stopwatch is read against.
    now: Date.now(),
    stopwatch: showStopwatch(game),
    countdownMs: game.countdownMs,
    countdownSound: game.countdownSound,
    players: people,
    standings: people.toSorted((a, b) => b.total - a.total),
    planned: all.filter((task) => !task.scored).map(({ id, title }) => ({ id, title })),
    // What a task without a name will be called if it is scored next.
    nextTitle: `Task ${scored.length + 1}`,
    scored: scored
      .map((task, index) => ({
        id: task.id,
        number: index + 1,
        title: task.title,
        // "Alex 5 · Cami 4 +1 bonus", highest first.
        summary: task.scores
          .toSorted((a, b) => b.score + b.bonus - (a.score + a.bonus))
          .map(({ playerId, score, bonus }) => {
            const name = people.find((player) => player.id === playerId)?.name;
            return `${name} ${score}${bonus ? ` ${bonus > 0 ? "+" : ""}${bonus} bonus` : ""}`;
          })
          .join(" · "),
      }))
      .toReversed(),
  };
};

export const actions: Actions = {
  ...lifeActions,

  score: async (event) => {
    const game = openGame(event, event.params.code);
    const input = fields(await event.request.formData());
    const people = players(db(), game.id);
    const name = v.safeParse(TaskName, input.name ?? "");
    const { scores, problems } = readScores(input, people);
    if (!name.success) problems.name = name.issues[0].message;
    if (people.length === 0) problems.form = "Add players in Setup before scoring a task.";
    if (!name.success || Object.keys(problems).length > 0) {
      return fail(400, { problems, values: input });
    }
    // A planned task by its id, or a new task with the typed name.
    const planned = /^\d+$/.test(input.task ?? "") ? Number(input.task) : null;
    if (!saveScores(db(), game.id, planned ?? { name: name.output || null }, scores)) {
      return fail(400, { problems: { form: "That task is no longer planned." }, values: input });
    }
    playSound(game.code, game.scoreSound);
    done(game.code, "scored");
  },

  // The next four are sent without leaving the page, so that a half-entered task stays.
  sound: async (event) => {
    const game = hostedGame(event, event.params.code);
    const { file } = fields(await event.request.formData());
    playSound(game.code, knownSound(file));
  },

  quiet: (event) => {
    tell(hostedGame(event, event.params.code).code, "sound", { stop: true });
  },

  volume: async (event) => {
    const game = hostedGame(event, event.params.code);
    const { volume } = fields(await event.request.formData());
    const percent = Number(volume);
    if (Number.isInteger(percent) && percent >= 0 && percent <= 100) {
      setVolume(db(), game.id, percent);
    }
  },

  watch: async (event) => {
    const game = hostedGame(event, event.params.code);
    const { act } = fields(await event.request.formData());
    if (act === "start" || act === "stop" || act === "reset") stopwatch(db(), game.id, act);
  },

  countdown: async (event) => {
    const game = hostedGame(event, event.params.code);
    const { minutes, seconds, sound } = fields(await event.request.formData());
    const ms = (Number(minutes || 0) * 60 + Number(seconds || 0)) * 1000;
    // From one second to a hundred minutes.
    if (!(ms >= 1000 && ms <= 6_000_000)) {
      return fail(400, {
        problems: { countdown: "Give a time between 1 second and 100 minutes." },
      });
    }
    startCountdown(db(), game.id, ms, knownSound(sound));
  },

  hide: (event) => {
    const game = openGame(event, event.params.code);
    setHidden(db(), game.id, true);
    done(game.code, "hidden");
  },

  show: (event) => {
    const game = openGame(event, event.params.code);
    setHidden(db(), game.id, false);
    done(game.code, "shown");
  },

  deleteTask: async (event) => {
    const game = openGame(event, event.params.code);
    const { task } = fields(await event.request.formData());
    deleteTask(db(), game.id, Number(task));
    done(game.code, "task-deleted");
  },
};
