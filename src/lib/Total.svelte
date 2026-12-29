<script lang="ts">
  import { cubicOut } from "svelte/easing";
  import { prefersReducedMotion, Tween } from "svelte/motion";

  // A total that counts up or down to a new value. Null is a hidden total.
  let { value }: { value: number | null } = $props();

  const shown = Tween.of(() => value ?? 0, {
    duration: () => (prefersReducedMotion.current ? 0 : 2000),
    easing: cubicOut,
  });
</script>

{value === null ? "?" : Math.round(shown.current)}
