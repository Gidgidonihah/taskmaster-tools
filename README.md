# TM-Tools

A scoreboard for Taskmaster-style party games. A host enters scores on a phone
or tablet, and the audience watches the scoreboard on a TV.

The app is being rebuilt on this branch. The host's screens and the scoreboard
are done, with sounds, a stopwatch and full screen. The old code is on
`master` .

## Hosting a game

A game has two screens, and both work on a phone, on a tablet and with a
keyboard alone.

- **Setup:** add the players, with a picture if you like, and enter the tasks
  you plan to play. A new game can start with the players of an earlier one.
- **Score:** pick the next task, tap each player's points, and save. The
  numbers run from 0 to the number of players. Bonus points are a field of
  their own and can be negative. Every task
  so far can have its scores edited or be deleted, and the game is ended here
  after the last task.

An ended game is kept and can be reopened. Until then nothing in it can
change.

## The scoreboard

Everyone with the game's code can open it, at `/CODE` . The host's screens
link to it and show it as a QR code.

- Each player is a framed picture with their total on a wax seal, lowest on
  the left. A player without a picture is shown by name.
- A new total counts up, the players slide to their new places, and the
  leader's frame grows. A browser set to reduce motion shows the change at
  once.
- The page never needs a reload. It follows the host live, and it connects
  again by itself after the server restarts or a tablet wakes up.
- **Hide scores**, on the Score screen, replaces every total with a question
  mark and puts the players in the order they joined. **Show scores** brings
  the totals back, for a reveal before the last task.
- When the game ends, the winner covers the board, with every other player
  and their total below. Players who tie for the most points share the win.
  "View game details" lists each task's points.

The look comes from the files in `material/theme` : the background photo, the
frame, the seal and the font.

## Sounds, stopwatch and full screen

- **Sounds:** every audio file in `material/sounds` (`.mp3` , `.m4a` , `.ogg`
  or `.wav`) is a button on the Score screen. A tap plays it on the
  scoreboard, one sound at a time. "Stop the sound" and the volume are next
  to the buttons. Setup chooses a sound for saved scores and one for the end
  of the game.
- **A scoreboard has its sound on.** A browser plays nothing until the page
  is touched, so the board says "Tap the screen for sound" until someone taps
  or presses a key anywhere on it. The speaker button in the corner turns
  the sound off.
- **Stopwatch:** Start, Stop and Reset are on the Score screen. The
  scoreboard shows the time in large digits while it runs, and until it is
  reset. The server keeps the start, so every screen shows the same time.
- **Countdown:** give minutes and seconds and a sound for the end. The
  scoreboard counts down to zero and plays the sound. The form remembers the
  time and the sound for the next task.
- **Full screen:** the button in the scoreboard's corner. An iPhone has no
  full screen for web pages. On an iPad or iPhone, "Add to Home Screen" opens
  the scoreboard without the browser's bars.

- [docs/behavior.md](docs/behavior.md) : what the app does, and what changes
- [docs/legacy/](docs/legacy/) : how the old app looks
- [material/](material/) : the images, sounds and font of the show's look

## Run it

```sh
docker compose up --build
```

The app is then at <http://localhost:3000> . Its data is in a Docker volume.

To reach it from another device, set `ORIGIN` to the address that device
uses, for example `ORIGIN=http://192.168.1.50:3000 docker compose up` . The
app refuses every form when the address in the browser differs from `ORIGIN` .

## Who can do what

- **Anyone** with a game's 4-letter code can watch its scoreboard.
- **A host** opens a game with its code and its password, on any device.
- **The admin** knows the server's `ADMIN_PASSWORD` . The admin creates games,
  sees all of them and can host each one. A game's own password is then
  optional, and it lets someone else host that one game.
- **Without `ADMIN_PASSWORD`** anyone can create a game and has to give it a
  password. Nobody gets a list of other people's games. This suits a public
  demo, together with `GAME_TTL_HOURS` .

A device stays signed in for 30 days. After 10 wrong passwords from one
address, the server refuses sign-ins from it for 15 minutes.

## Settings

All are environment variables, and all but `ORIGIN` are optional. A wrong
value stops the start with a message that names it.

| Variable          | Meaning                                               | Default            |
| ----------------- | ----------------------------------------------------- | ------------------ |
| `ORIGIN`          | The address people type to reach the app              | None               |
| `ADMIN_PASSWORD`  | Who may create games, at least 8 characters           | Anyone             |
| `GAME_TTL_HOURS`  | Games are deleted this long after they are created    | Kept               |
| `UPLOADS`         | Whether players can have pictures: `on` or `off`      | `on`               |
| `DATA_DIR`        | The folder for the database and the uploaded pictures | `data`             |
| `PORT`            | The port the server listens on                        | `3000`             |
| `BODY_SIZE_LIMIT` | The largest form, which bounds a picture upload       | `20M` in the image |
| `TZ`              | The time zone of the dates on the host's pages        | UTC                |

Behind a reverse proxy, also set `ADDRESS_HEADER=X-Forwarded-For` and
`XFF_DEPTH=1` , so that the limit on wrong passwords counts per visitor and
not for the proxy.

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
- `src/lib/server/games.ts` and `sessions.ts` : games, and who may host them
- `src/lib/server/play.ts` and `pictures.ts` : players, tasks, scores and pictures
- `src/lib/server/board.ts` and `live.ts` : what a scoreboard shows, and how it hears of a change
- `src/lib/forms.ts` : the rules for everything a person types
- `src/lib/*.svelte` : the parts the screens share
- `docs/design/mockup.html` : the design the host's screens follow
- `src/routes/` : the pages
- `tests/` : the browser tests, which run in Chromium and WebKit
