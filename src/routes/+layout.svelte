<script lang="ts">
  import "../app.css";
  import { page } from "$app/state";
  import type { LayoutProps } from "./$types";

  let { children }: LayoutProps = $props();
  // The scoreboard fills the screen and has the show's look, not the host's.
  const bare = $derived(page.route.id === "/[code]" && !page.error);
</script>

{#if bare}
  {@render children()}
{:else}
  <header class="topbar">
    <a href="/" class="brand">Taskmaster Tools</a>
  </header>

  <main>
    {@render children()}
  </main>
{/if}
