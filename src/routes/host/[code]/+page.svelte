<script lang="ts">
  import Avatar from "#lib/Avatar.svelte";
  import Confirm from "#lib/Confirm.svelte";
  import Field from "#lib/Field.svelte";
  import ScoreRows from "#lib/ScoreRows.svelte";
  import Stopwatch from "#lib/Stopwatch.svelte";
  import { enhance } from "$app/forms";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();
  const problems = $derived((form?.problems ?? {}) as Record<string, string>);
  const values = $derived((form?.values ?? {}) as Record<string, string>);

  // The stopwatch and the sounds are sent without leaving the page, so that a
  // half-entered task stays as it is.
  const stay = enhance(() => ({ update }) => update({ reset: false }));
</script>

<svelte:head>
  <title>Score · {data.name} · Taskmaster Tools</title>
</svelte:head>

<div class="panes">
  <section aria-labelledby="score-title">
    <h2 id="score-title">Score a task</h2>
    {#if data.ended}
      <p>The game has ended.</p>
      <form method="POST" action="?/reopen">
        <button type="submit" class="quiet">Reopen game</button>
      </form>
    {:else if data.players.length === 0}
      <p>There are no players yet. <a href="/host/{data.code}/setup">Add players in Setup.</a></p>
    {:else}
      <form method="POST" action="?/score" class="score">
        {#if problems.form}<p class="problem" role="alert">{problems.form}</p>{/if}
        {#if data.planned.length > 0}
          <div class="field">
            <label for="task">Task</label>
            <!-- The value is set here because a browser left alone picks the last option after an in-app page change. -->
            <select id="task" name="task" value={values.task ?? String(data.planned[0].id)}>
              {#each data.planned as task (task.id)}
                <option value={String(task.id)}>
                  {task.title}
                </option>
              {/each}
              <option value="new">
                A task that is not planned…
              </option>
            </select>
          </div>
        {/if}
        <!-- Without planned tasks this is the only task field. With them, CSS shows it for "not planned". -->
        <div class="new-task">
          <Field
            label="Task name (optional)"
            name="name"
            hint="Without a name it is called “{data.nextTitle}”."
            defaultValue={values.name ?? ""}
            problem={problems.name}
            maxlength={80}
            autocomplete="off"
          />
        </div>
        <ScoreRows players={data.players} {values} {problems} />
        <div class="actions">
          <button type="submit" class="big">Save scores</button>
          <button type="reset" class="quiet">Clear the form</button>
        </div>
      </form>

    {/if}
    {#if !data.ended}
      <h2 id="end-title">End the game</h2>
      <p class="hint">After the last task. The game and its scoreboard are kept.</p>
      <button type="button" class="quiet" commandfor="end-game" command="show-modal">
        End game…
      </button>
      <Confirm
        id="end-game"
        title="End {data.name}?"
        action="?/end"
        confirm="End game"
        keep="Keep playing"
      >
        <p>Save the last task's scores first. Nothing can change after this until the game is reopened.</p>
      </Confirm>
    {/if}
  </section>

  <div>
    <section aria-labelledby="standings-title">
      <h2 id="standings-title">Standings</h2>
      {#if data.standings.length === 0}
        <p class="hint">No players yet.</p>
      {:else}
        <ol class="list">
          {#each data.standings as player (player.id)}
            <li class="row">
              <Avatar {player} small />
              <span class="who">{player.name}</span>
              <strong class="total">{player.total}</strong>
            </li>
          {/each}
        </ol>
      {/if}
      {#if !data.ended}
        <form method="POST" action={data.hidden ? "?/show" : "?/hide"} class="reveal">
          <p class="hint">
            {data.hidden
              ? "The scoreboard is hiding the totals and the order."
              : "The scoreboard shows the totals."}
          </p>
          <button type="submit" class="quiet">
            {data.hidden ? "Show scores on the scoreboard" : "Hide scores on the scoreboard"}
          </button>
        </form>
      {/if}
    </section>

    <section aria-labelledby="watch-title">
      <h2 id="watch-title">Stopwatch</h2>
      <p class="clock"><Stopwatch {...data.stopwatch} now={data.now} /></p>
      <form method="POST" action="?/watch" {@attach stay} class="actions">
        {#if data.stopwatch.startedAt === null}
          <button type="submit" name="act" value="start">Start</button>
        {:else}
          <button type="submit" name="act" value="stop">Stop</button>
        {/if}
        <button type="submit" name="act" value="reset" class="quiet">Reset</button>
      </form>
      <p class="hint">The scoreboard shows it while it runs, and until it is reset.</p>
      <form method="POST" action="?/countdown" {@attach stay} class="card countdown">
        <h3>Count down</h3>
        {#if problems.countdown}<p class="problem" role="alert">{problems.countdown}</p>{/if}
        <div class="amounts">
          <div class="field">
            <label for="minutes">Minutes</label>
            <input
              id="minutes"
              name="minutes"
              type="number"
              inputmode="numeric"
              min="0"
              max="100"
              defaultValue={Math.floor(data.countdownMs / 60_000)}
            />
          </div>
          <div class="field">
            <label for="seconds">Seconds</label>
            <input
              id="seconds"
              name="seconds"
              type="number"
              inputmode="numeric"
              min="0"
              max="59"
              defaultValue={Math.floor(data.countdownMs / 1000) % 60}
            />
          </div>
        </div>
        {#if data.sounds.length > 0}
          <div class="field">
            <label for="finish">Sound at the end</label>
            <select id="finish" name="sound" value={data.countdownSound ?? ""}>
              <option value="">No sound</option>
              {#each data.sounds as sound (sound.file)}
                <option value={sound.file}>{sound.label}</option>
              {/each}
            </select>
          </div>
        {/if}
        <button type="submit" class="quiet">Start countdown</button>
      </form>
    </section>

    {#if data.sounds.length > 0}
      <section aria-labelledby="sounds-title">
        <h2 id="sounds-title">Sounds</h2>
        <p class="hint">A tap plays the sound on each scoreboard that has its sound turned on.</p>
        <form method="POST" action="?/sound" {@attach stay} class="actions">
          {#each data.sounds as sound (sound.file)}
            <button type="submit" name="file" value={sound.file} class="quiet">{sound.label}</button>
          {/each}
        </form>
        <form method="POST" action="?/quiet" {@attach stay} class="actions">
          <button type="submit" class="quiet danger">Stop the sound</button>
        </form>
        <form method="POST" action="?/volume" {@attach stay} class="field volume">
          <label for="volume">Volume</label>
          <input
            id="volume"
            name="volume"
            type="range"
            min="0"
            max="100"
            step="5"
            defaultValue={data.volume}
            onchange={(event) => event.currentTarget.form?.requestSubmit()}
          />
          <noscript><button type="submit" class="quiet">Set volume</button></noscript>
        </form>
      </section>
    {/if}

    <section aria-labelledby="scored-title">
      <h2 id="scored-title">Tasks so far</h2>
      {#if data.scored.length === 0}
        <p class="hint">No task is scored yet.</p>
      {:else}
        <ol class="list" reversed>
          {#each data.scored as task (task.id)}
            <li class="row task">
              <span class="num">{task.number}</span>
              <span class="who">{task.title}<small>{task.summary}</small></span>
              {#if !data.ended}
                <span class="acts">
                  <a class="button" href="/host/{data.code}/tasks/{task.id}">
                    Edit scores <span class="sr">of {task.title}</span>
                  </a>
                  <button
                    type="button"
                    class="quiet danger"
                    commandfor="delete-task-{task.id}"
                    command="show-modal"
                  >
                    Delete <span class="sr">{task.title}</span>
                  </button>
                </span>
                <Confirm
                  id="delete-task-{task.id}"
                  title="Delete {task.title}?"
                  action="?/deleteTask"
                  fields={{ task: task.id }}
                  confirm="Delete task"
                  keep="Keep task"
                >
                  <p>This removes the task and its scores. It cannot be undone.</p>
                </Confirm>
              {/if}
            </li>
          {/each}
        </ol>
      {/if}
    </section>
  </div>
</div>

<style>
  .total {
    font-size: var(--t-h2);
    font-variant-numeric: tabular-nums;
  }

  .clock {
    margin: 0;
    font-size: var(--t-h1);
    font-variant-numeric: tabular-nums;
  }

  .amounts {
    display: flex;
    gap: var(--s3);
  }

  .amounts .field {
    flex: 1;
  }

  .volume {
    margin-top: var(--s4);
  }

  input[type="range"] {
    padding: 0;
    border: 0;
    background: none;
    accent-color: var(--accent);
  }

  .reveal {
    margin-top: var(--s3);
  }

  /* The name field is for a task that is not planned. */
  .score:has(select) .new-task {
    display: none;
  }

  .score:has(option[value="new"]:checked) .new-task {
    display: block;
  }
</style>
