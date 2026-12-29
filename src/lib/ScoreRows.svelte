<script lang="ts">
  import Avatar from "./Avatar.svelte";

  // One row for each player: tap a number of points, and add bonus points. readScores in forms.ts reads these fields.
  interface Props {
    players: { id: number; name: string; picture: string | null; total: number }[];
    /** What the fields start with, by field name. */
    values?: Record<string, string>;
    /** What is wrong, by field name, after the form was sent. */
    problems?: Record<string, string>;
  }

  let { players, values = {}, problems = {} }: Props = $props();

  // As many points as there are players, as on the show. A score from before
  // that is outside that range keeps a button of its own, so that editing a
  // task does not lose it.
  const choices = (current: string | undefined) => {
    const numbers = Array.from({ length: players.length + 1 }, (_, points) => points);
    const kept = Number(current);
    return current === undefined || numbers.includes(kept) ? numbers : [...numbers, kept];
  };
</script>

<ul class="list">
  {#each players as player (player.id)}
    <li class="row">
      <Avatar {player} />
      <span class="who">{player.name}<small>{player.total} so far</small></span>
      <fieldset aria-describedby={problems[`points-${player.id}`] ? `problem-${player.id}` : undefined}>
        <legend class="sr">Points for {player.name}</legend>
        {#each choices(values[`points-${player.id}`]) as points (points)}
          <label class="chip">
            <input
              type="radio"
              name="points-{player.id}"
              value={points}
              defaultChecked={values[`points-${player.id}`] === String(points)}
            />
            <span>{points}</span>
          </label>
        {/each}
      </fieldset>
      <label class="bonus">
        <span>Bonus <span class="sr">points for {player.name}</span></span>
        <input
          name="bonus-{player.id}"
          placeholder="0"
          autocomplete="off"
          defaultValue={values[`bonus-${player.id}`] ?? ""}
        />
      </label>
      {#if problems[`points-${player.id}`]}
        <p id="problem-{player.id}" class="problem">{problems[`points-${player.id}`]}</p>
      {/if}
    </li>
  {/each}
</ul>

<style>
  fieldset {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s1);
    margin: 0;
    padding: 0;
    border: 0;
  }

  .chip input {
    position: absolute;
    opacity: 0;
  }

  .chip span {
    display: grid;
    place-items: center;
    width: var(--target);
    height: var(--target);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--surface);
    font-weight: 600;
    cursor: pointer;
  }

  .chip input:checked + span {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
  }

  .chip input:focus-visible + span {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  .bonus {
    display: flex;
    align-items: center;
    gap: var(--s2);
    color: var(--muted);
    font-size: var(--t-small);
  }

  .bonus input {
    width: 3.5rem;
    color: var(--ink);
    text-align: center;
  }

  .problem {
    flex-basis: 100%;
    margin: 0;
  }

  @media (max-width: 34rem) {
    .who {
      flex-basis: calc(100% - 4rem);
    }

    /* The numbers and the bonus share the row's lines. */
    fieldset {
      display: contents;
    }

    .chip span {
      width: 2.9rem;
    }
  }
</style>
