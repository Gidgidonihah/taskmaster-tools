import { defineEnvVars } from "@sveltejs/kit/env";
import {
  adminPassword,
  dataDir,
  gameTtlHours,
  materialDir,
  uploads,
} from "#lib/server/settings.ts";

export const variables = defineEnvVars({
  ADMIN_PASSWORD: {
    schema: adminPassword,
    description: "Who may create games. Unset means anyone.",
  },
  GAME_TTL_HOURS: {
    schema: gameTtlHours,
    description: "Games older than this are deleted. Unset means games are kept.",
  },
  UPLOADS: {
    schema: uploads,
    description: 'Whether players can have pictures: "on" or "off".',
  },
  MATERIAL_DIR: {
    schema: materialDir,
    description: "The folder with the theme and the sounds. The app runs without it.",
  },
  DATA_DIR: {
    schema: dataDir,
    description: "The folder that holds the database and the uploaded pictures.",
  },
});
