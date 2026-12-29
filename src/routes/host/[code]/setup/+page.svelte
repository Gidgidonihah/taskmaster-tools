<script lang="ts">
  import Avatar from "#lib/Avatar.svelte";
  import Confirm from "#lib/Confirm.svelte";
  import Field from "#lib/Field.svelte";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();

  // What the server said about the form with this name, if it was the one sent.
  const problems = (name: string) => (form?.form === name ? form.problems : {}) as Record<string, string>;
  const values = (name: string) => (form?.form === name ? form.values : {}) as Record<string, string>;
</script>

<svelte:head>
  <title>Setup · {data.name} · Taskmaster Tools</title>
</svelte:head>

<div class="panes">
  <section aria-labelledby="players-title">
    <h2 id="players-title">Players</h2>
    {#if data.players.length === 0}
      <p class="hint">No players yet.</p>
    {:else}
      <ul class="list">
        {#each data.players as player (player.id)}
          <li class="row">
            <Avatar {player} />
            <span class="who">{player.name}</span>
            {#if !data.ended}
              <span class="acts">
                <a class="button" href="/host/{data.code}/players/{player.id}">
                  Edit <span class="sr">{player.name}</span>
                </a>
                <button
                  type="button"
                  class="quiet danger"
                  commandfor="remove-player-{player.id}"
                  command="show-modal"
                >
                  Remove <span class="sr">{player.name}</span>
                </button>
              </span>
              <Confirm
                id="remove-player-{player.id}"
                title="Remove {player.name}?"
                action="?/removePlayer"
                fields={{ player: player.id }}
                confirm="Remove player"
                keep="Keep player"
              >
                <p>This removes the player with their picture and every score they have. It cannot be undone.</p>
              </Confirm>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}

    {#if !data.ended}
      <form method="POST" action="?/addPlayer" enctype="multipart/form-data" class="card">
        <h3>Add a player</h3>
        <Field
          label="Name"
          name="name"
          defaultValue={values("player").name ?? ""}
          problem={problems("player").name}
          required
          maxlength={40}
          autocomplete="off"
        />
        {#if data.uploads}
          <Field
            label="Picture (optional)"
            name="picture"
            type="file"
            accept="image/*"
            problem={problems("player").picture}
          />
        {/if}
        <button type="submit">Add player</button>
      </form>
    {/if}
  </section>

  <section aria-labelledby="planned-title">
    <h2 id="planned-title">Planned tasks</h2>
    <p class="hint">
      Enter the tasks before the party. During the game you pick the next one and only enter scores.
    </p>
    {#if data.planned.length > 0}
      <ul class="list">
        {#each data.planned as task (task.id)}
          <li class="row task">
            <span class="who">{task.title}</span>
            {#if !data.ended}
              <span class="acts">
                <a class="button" href="/host/{data.code}/tasks/{task.id}">
                  Rename <span class="sr">{task.title}</span>
                </a>
                <form method="POST" action="?/removeTask">
                  <input type="hidden" name="task" value={task.id} />
                  <button type="submit" class="quiet danger">
                    Remove <span class="sr">{task.title}</span>
                  </button>
                </form>
              </span>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
    {#if !data.ended}
      <form method="POST" action="?/addTask" class="inline-add">
        <Field
          label="Task"
          name="name"
          placeholder="Leave empty for a task without a name"
          defaultValue={values("task").name ?? ""}
          problem={problems("task").name}
          maxlength={80}
          autocomplete="off"
        />
        <button type="submit">Add task</button>
      </form>
    {/if}
  </section>
</div>

{#if data.sounds.length > 0 && !data.ended}
  <section aria-labelledby="sounds-title">
    <h2 id="sounds-title">Sounds</h2>
    <form method="POST" action="?/sounds" class="card">
      <p class="hint">The scoreboard can play a sound by itself. The Score screen has the rest.</p>
      <div class="field">
        <label for="score-sound">When scores are saved</label>
        <select id="score-sound" name="score" value={data.scoreSound ?? ""}>
          <option value="">No sound</option>
          {#each data.sounds as sound (sound.file)}
            <option value={sound.file}>{sound.label}</option>
          {/each}
        </select>
      </div>
      <div class="field">
        <label for="winner-sound">When the game ends</label>
        <select id="winner-sound" name="winner" value={data.winnerSound ?? ""}>
          <option value="">No sound</option>
          {#each data.sounds as sound (sound.file)}
            <option value={sound.file}>{sound.label}</option>
          {/each}
        </select>
      </div>
      <div class="actions">
        <button type="submit">Save sounds</button>
      </div>
    </form>
  </section>
{/if}

<section aria-labelledby="game-title">
  <h2 id="game-title">This game</h2>
  <p class="hint">
    Ending a game keeps it and its scoreboard. Nothing in it can change until it is reopened.
  </p>
  <div class="actions">
    {#if data.ended}
      <form method="POST" action="?/reopen">
        <button type="submit" class="quiet">Reopen game</button>
      </form>
    {:else}
      <button type="button" class="quiet" commandfor="end-game" command="show-modal">
        End game…
      </button>
    {/if}
    <button type="button" class="quiet danger" commandfor="delete-game" command="show-modal">
      Delete game…
    </button>
  </div>
</section>

<Confirm id="end-game" title="End {data.name}?" action="?/end" confirm="End game" keep="Keep playing">
  <p>Nothing can change after this until the game is reopened.</p>
</Confirm>
<Confirm
  id="delete-game"
  title="Delete {data.name}?"
  action="?/delete"
  confirm="Delete game"
  keep="Keep game"
>
  <p>This removes the game with its players, their pictures and every score. It cannot be undone.</p>
</Confirm>
