<script lang="ts">
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<svelte:head>
  <title>{data.name} · Host · TM-Tools</title>
</svelte:head>

<p><a href="/host">All your games</a></p>
<h1>{data.name}</h1>

<dl>
  <dt>Game code</dt>
  <dd>{data.code}</dd>
  <dt>Scoreboard</dt>
  <dd><a href="/{data.code}">{data.scoreboard}</a></dd>
  <dt>State</dt>
  <dd>{data.ended ? `Ended on ${data.ended}` : "Live"}</dd>
</dl>

{#if data.ended}
  <p>This game has ended. Nothing in it can change until it is reopened.</p>
{/if}

<div class="actions">
  {#if data.ended}
    <form method="POST" action="?/reopen"><button type="submit">Reopen game</button></form>
  {:else}
    <form method="POST" action="?/end"><button type="submit">End game</button></form>
  {/if}
  <button type="button" class="danger" commandfor="delete-game" command="show-modal">
    Delete game…
  </button>
</div>

<dialog id="delete-game" aria-labelledby="delete-game-title">
  <h2 id="delete-game-title">Delete {data.name}?</h2>
  <p>
    This removes the game with its players, their pictures and every score. It cannot be undone.
  </p>
  <div class="actions">
    <form method="POST" action="?/delete"><button type="submit" class="danger">Delete game</button></form>
    <button type="button" class="quiet" commandfor="delete-game" command="close">Keep game</button>
  </div>
</dialog>
