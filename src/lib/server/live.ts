/** An open scoreboard: how to send it the game again or something else, and how to hang up. */
interface Watcher {
  send: () => void;
  tell: (event: string, data: unknown) => void;
  close: () => void;
}

// ponytail: watchers live in this process's memory, so the app runs as one process. Two would need a shared channel.
const watchers = new Map<string, Set<Watcher>>();

const of = (code: string) => [...(watchers.get(code) ?? [])];

/** Registers a scoreboard of the game with this code. Returns how to remove it. */
export function watch(code: string, watcher: Watcher): () => void {
  const set = watchers.get(code) ?? new Set();
  watchers.set(code, set.add(watcher));
  return () => {
    set.delete(watcher);
    if (set.size === 0) watchers.delete(code);
  };
}

/** Tells every scoreboard of a game that something in it changed. */
export function changed(code: string) {
  for (const watcher of of(code)) watcher.send();
}

/** Sends every scoreboard of a game something that is not part of the game, such as a sound to play. */
export function tell(code: string, event: string, data: unknown) {
  for (const watcher of of(code)) watcher.tell(event, data);
}

/** Hangs up on every scoreboard. They connect again by themselves. */
export function closeAll() {
  for (const code of [...watchers.keys()]) for (const watcher of of(code)) watcher.close();
}
