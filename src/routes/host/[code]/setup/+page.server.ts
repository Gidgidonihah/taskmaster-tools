import { fail, redirect } from "@sveltejs/kit";
import * as v from "valibot";
import { fields, PlayerName, TaskName } from "#lib/forms.ts";
import { db } from "#lib/server/app.ts";
import { deleteGame, setSounds } from "#lib/server/games.ts";
import {
  done,
  hostedGame,
  lifeActions,
  openGame,
  PICTURE_PROBLEM,
  showPlayer,
  uploadedPicture,
  uploadsOn,
} from "#lib/server/host.ts";
import { removePicture } from "#lib/server/pictures.ts";
import { addPlayer, addTask, deleteTask, players, removePlayer, tasks } from "#lib/server/play.ts";
import { knownSound, soundFiles, soundLabel } from "#lib/server/sounds.ts";
import { DATA_DIR } from "$app/env/private";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = (event) => {
  const game = hostedGame(event, event.params.code);
  return {
    players: players(db(), game.id).map(showPlayer),
    planned: tasks(db(), game.id)
      .filter((task) => !task.scored)
      .map(({ id, title }) => ({ id, title })),
    uploads: uploadsOn(),
    sounds: soundFiles().map((file) => ({ file, label: soundLabel(file) })),
    scoreSound: game.scoreSound,
    winnerSound: game.winnerSound,
  };
};

export const actions: Actions = {
  ...lifeActions,

  addPlayer: async (event) => {
    const game = openGame(event, event.params.code);
    const data = await event.request.formData();
    const name = v.safeParse(PlayerName, data.get("name"));
    const values = { name: String(data.get("name") ?? "") };
    if (!name.success) {
      return fail(400, { form: "player", problems: { name: name.issues[0].message }, values });
    }
    let picture: string | null;
    try {
      picture = await uploadedPicture(data);
    } catch {
      return fail(400, { form: "player", problems: { picture: PICTURE_PROBLEM }, values });
    }
    addPlayer(db(), game.id, name.output, picture);
    done(game.code, "player-added", "/setup");
  },

  removePlayer: async (event) => {
    const game = openGame(event, event.params.code);
    const { player } = fields(await event.request.formData());
    removePicture(DATA_DIR, removePlayer(db(), game.id, Number(player)));
    done(game.code, "player-removed", "/setup");
  },

  addTask: async (event) => {
    const game = openGame(event, event.params.code);
    const input = fields(await event.request.formData());
    const name = v.safeParse(TaskName, input.name ?? "");
    if (!name.success) {
      return fail(400, {
        form: "task",
        problems: { name: name.issues[0].message },
        values: { name: input.name ?? "" },
      });
    }
    addTask(db(), game.id, name.output || null);
    done(game.code, "task-added", "/setup");
  },

  removeTask: async (event) => {
    const game = openGame(event, event.params.code);
    const { task } = fields(await event.request.formData());
    // Only a planned task is removed here. A scored one is deleted from the Score page.
    if (tasks(db(), game.id).some((planned) => planned.id === Number(task) && !planned.scored)) {
      deleteTask(db(), game.id, Number(task));
    }
    done(game.code, "task-removed", "/setup");
  },

  sounds: async (event) => {
    const game = openGame(event, event.params.code);
    const { score, winner } = fields(await event.request.formData());
    setSounds(db(), game.id, knownSound(score), knownSound(winner));
    done(game.code, "sounds-saved", "/setup");
  },

  delete: (event) => {
    deleteGame(db(), hostedGame(event, event.params.code).id, DATA_DIR);
    redirect(303, "/host");
  },
};
