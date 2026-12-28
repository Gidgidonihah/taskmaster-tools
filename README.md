# TM-Tools

A scoreboard for Taskmaster-style party games. A host enters scores on a phone
or tablet, and the audience watches the scoreboard on a TV.

The app is being rebuilt on this branch, and it does not run a game yet. The
old code is on `master` .

- [docs/behavior.md](docs/behavior.md) : what the app does, and what changes
- [docs/legacy/](docs/legacy/) : how the old app looks
- [material/](material/) : the images, sounds and font of the show's look

## Run it

```sh
docker compose up --build
```

The app is then at <http://localhost:3000> . Its data is in a Docker volume.

## Settings

All are optional environment variables. A wrong value stops the start with a
message that names it.

| Variable         | Meaning                                               | Default |
| ---------------- | ----------------------------------------------------- | ------- |
| `ADMIN_PASSWORD` | Who may create games, at least 8 characters           | Anyone  |
| `GAME_TTL_HOURS` | Games older than this are deleted                     | Kept    |
| `UPLOADS`        | Whether players can have pictures: `on` or `off`      | `on`    |
| `DATA_DIR`       | The folder for the database and the uploaded pictures | `data`  |
| `PORT`           | The port the server listens on                        | `3000`  |

## Develop

It needs Node 26 and pnpm.

```sh
pnpm install
pnpm exec playwright install   # the browsers for the tests, once
pnpm dev                       # the app, reloading as files change
pnpm check                     # lint, types, unit tests, build, browser tests
pnpm format                    # fix formatting and lint findings
```

On a machine with Docker and no Node, `scripts/check-in-docker.sh` runs the
same checks and lints the `Dockerfile` .

The stack is SvelteKit with Svelte 5 and TypeScript, SQLite through Node's
built-in module, Biome, Vitest and Playwright.

- `src/env.ts` : the settings
- `src/lib/server/db.ts` : the database and its migrations
- `src/routes/` : the pages
- `tests/` : the browser tests, which run in Chromium and WebKit
