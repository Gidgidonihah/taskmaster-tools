<script lang="ts">
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<svelte:head>
  <title>{data.name} · TM-Tools</title>
</svelte:head>

<h1>{data.name}</h1>
<p>Game code {data.code}</p>
{#if data.ended}
  <p>This game has ended.</p>
{/if}
<p>The scoreboard is not built yet.</p>
