<script lang="ts">
  // The stopwatch's time, counting while it runs. The server keeps when it was
  // started, so every screen shows the same time, whenever it was opened.
  interface Props {
    /** When it was started, on the server's clock. Null while it stands still. */
    startedAt: number | null;
    /** What it had counted before that. */
    ms: number;
    /** The server's clock when this was read. */
    now: number;
  }

  let { startedAt, ms, now }: Props = $props();

  // How far the server's clock is ahead of this device's.
  const ahead = $derived(now - Date.now());
  let clock = $state(Date.now());
  $effect(() => {
    if (startedAt === null) return;
    clock = Date.now();
    const timer = setInterval(() => {
      clock = Date.now();
    }, 100);
    return () => clearInterval(timer);
  });
  const elapsed = $derived(ms + (startedAt === null ? 0 : Math.max(0, clock + ahead - startedAt)));
  const two = (number: number) => String(Math.floor(number)).padStart(2, "0");
</script>

<time>{Math.floor(elapsed / 60_000)}:{two((elapsed / 1000) % 60)}.{Math.floor(elapsed / 100) % 10}</time>
