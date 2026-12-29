# Contributing

Bug reports, ideas and pull requests are welcome.

## Before you open a pull request

1. Open an issue first for anything larger than a fix, so we can agree on the
   change before you build it.
2. Run every check. A pull request is merged when they pass.

   ```sh
   pnpm install
   pnpm exec playwright install   # once
   pnpm check
   ```

   On a machine with Docker and no Node, `scripts/check-in-docker.sh` does
   the same. GitHub Actions runs `pnpm check` on every pull request.
3. Add or change a test for what you changed. A screen that changes needs its
   browser test in `tests/` , and those tests include an accessibility scan.

The README's "Develop" section says where things are.

## What the checks expect

- `pnpm format` fixes formatting and most lint findings.
- The host's screens work with a keyboard alone and with a screen reader.
- Pages are served with a security header that allows no inline script or
  style.
- A change to the database is a new migration in `src/lib/server/db.ts` .
  Migrations that were released are not edited.
- The stored screenshots under `tests/` are made on Linux. To renew them, run
  `pnpm exec playwright test --update-snapshots` in the Playwright Docker
  image that `scripts/check-in-docker.sh` names.

## Commits

One change per commit. The subject is an imperative sentence of about 50
characters with a [gitmoji](https://gitmoji.dev) at the end, and the body says
why.

```text
Add a countdown to the stopwatch ✨

A task with a time limit needed a phone beside the host's screen.
```
