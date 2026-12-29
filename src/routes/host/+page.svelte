<script lang="ts">
  import Field from "#lib/Field.svelte";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();

  // What the server said about the form with this name, if it was the one sent.
  const problems = (name: string) => (form?.form === name ? form.problems : {});
  const values = (name: string) => (form?.form === name ? form.values : {});
</script>

<svelte:head>
  <title>Host a game · Taskmaster Tools</title>
</svelte:head>

<div class="narrow">
<h1>Host a game</h1>

{#if data.games.length > 0}
  <h2>{data.admin ? "All games" : "Your games"}</h2>
  <table>
    <thead>
      <tr>
        <th scope="col">Game</th>
        <th scope="col">Code</th>
        <th scope="col">Created</th>
        <th scope="col">Players</th>
        <th scope="col">State</th>
      </tr>
    </thead>
    <tbody>
      {#each data.games as game (game.code)}
        <tr>
          <th scope="row"><a href="/host/{game.code}">{game.name}</a></th>
          <td>{game.code}</td>
          <td>{game.created}</td>
          <td>{game.players}</td>
          <td>{game.ended ? "Ended" : "Live"}</td>
        </tr>
      {/each}
    </tbody>
  </table>
{/if}

{#if data.canCreate}
  <h2>Create a game</h2>
  <form method="POST" action="?/create">
    {#if problems("create").form}<p class="problem" role="alert">{problems("create").form}</p>{/if}
    <Field
      label="Name"
      name="name"
      defaultValue={values("create").name ?? ""}
      problem={problems("create").name}
      required
      maxlength={60}
      autocomplete="off"
    />
    <Field
      label={data.adminOnly ? "Password (optional)" : "Password"}
      name="password"
      type="password"
      hint={data.adminOnly
        ? "With a password, someone else can host this game without the admin password."
        : "At least 6 characters. You need it to come back to this game."}
      problem={problems("create").password}
      required={!data.adminOnly}
      autocomplete="new-password"
    />
    {#if data.games.length > 0}
      <div class="field">
        <label for="from">Start with the players from</label>
        <p id="from-hint" class="hint">Their names and pictures are copied. Their scores are not.</p>
        <select id="from" name="from" aria-describedby="from-hint">
          <option value="">No game</option>
          {#each data.games as game (game.code)}
            <option value={game.code}>{game.name} ({game.players} players)</option>
          {/each}
        </select>
      </div>
    {/if}
    <button type="submit">Create game</button>
  </form>
{:else}
  <h2>Sign in as the admin</h2>
  <p>On this server only the admin can create games.</p>
  <form method="POST" action="?/admin">
    {#if problems("admin").form}<p class="problem" role="alert">{problems("admin").form}</p>{/if}
    <Field
      label="Admin password"
      name="password"
      type="password"
      problem={problems("admin").password}
      required
      autocomplete="current-password"
    />
    <button type="submit">Sign in</button>
  </form>
{/if}

{#if !data.admin}
  <h2>Open a game with its password</h2>
  <form method="POST" action="?/open">
    {#if problems("open").form}<p class="problem" role="alert">{problems("open").form}</p>{/if}
    <Field
      label="Game code"
      name="code"
      defaultValue={values("open").code ?? data.code}
      required
      autocomplete="off"
      autocapitalize="characters"
      spellcheck="false"
    />
    <Field
      label="Game password"
      name="password"
      type="password"
      problem={problems("open").password}
      required
      autocomplete="current-password"
    />
    <button type="submit">Open game</button>
  </form>
{/if}

{#if data.signedIn}
  <form method="POST" action="?/signOut" class="actions">
    <button type="submit" class="quiet">Sign out on this device</button>
  </form>
{/if}
</div>
