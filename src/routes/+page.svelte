<script lang="ts">
  import Field from "#lib/Field.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<svelte:head>
  <title>Taskmaster Tools</title>
</svelte:head>

<h1>Taskmaster Tools</h1>
<p>A scoreboard for Taskmaster-style party games.</p>

<form method="GET" action="/">
  <Field
    label="Game code"
    name="code"
    hint="The 4 letters that the host gave you."
    defaultValue={data.entered}
    problem={data.problem}
    required
    autocomplete="off"
    autocapitalize="characters"
    spellcheck="false"
  />
  <button type="submit">Watch the scoreboard</button>
</form>

<p><a href="/host">Host a game</a></p>

{#if data.ttlHours}
  <p>Games on this server are deleted {data.ttlHours} hours after they are created.</p>
{/if}
