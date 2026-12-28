/**
 * Counts events per key, such as wrong passwords from one address, and says
 * when a key has had too many in a period of time.
 * ponytail: the counts are in memory, so they reset at a restart and are not
 * shared between processes. Move them to the database if the app ever runs as several.
 */
export function createLimiter(max: number, periodMs: number) {
  const events = new Map<string, number[]>();
  const recent = (key: string, now: number) =>
    (events.get(key) ?? []).filter((time) => time > now - periodMs);
  return {
    /** Whether the key has reached the limit. */
    blocked(key: string, now = Date.now()): boolean {
      return recent(key, now).length >= max;
    },
    /** Counts one event for the key. */
    record(key: string, now = Date.now()) {
      for (const other of events.keys()) {
        if (recent(other, now).length === 0) events.delete(other);
      }
      events.set(key, [...recent(key, now), now]);
    },
  };
}
