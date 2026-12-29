/** An open scoreboard: how to send it the game again, and how to hang up. */
interface Watcher {
  send: () => void;
  close: () => void;
}

// ponytail: watchers live in this process's memory, so the app runs as one process. Two would need a shared channel.
const watchers = new Map<string, Set<Watcher>>();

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
  for (const watcher of [...(watchers.get(code) ?? [])]) watcher.send();
}

/** Hangs up on every scoreboard. They connect again by themselves. */
export function closeAll() {
  for (const set of [...watchers.values()]) for (const watcher of [...set]) watcher.close();
}
