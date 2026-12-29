<script lang="ts">
  import Field from "#lib/Field.svelte";
  import ScoreRows from "#lib/ScoreRows.svelte";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();
  const problems = $derived((form?.problems ?? {}) as Record<string, string>);
  const values = $derived((form?.values ?? data.values) as Record<string, string>);
</script>

<svelte:head>
  <title>{data.task.title} · {data.name} · Taskmaster Tools</title>
</svelte:head>

<form method="POST" class="narrow">
  <h2>{data.task.scored ? "Edit scores" : "Rename"}: {data.task.title}</h2>
  <Field
    label="Task name (optional)"
    name="name"
    defaultValue={values.name ?? data.task.name}
    problem={problems.name}
    maxlength={80}
    autocomplete="off"
  />
  {#if data.task.scored}
    <ScoreRows players={data.players} {values} {problems} />
  {/if}
  <div class="actions">
    <button type="submit">Save changes</button>
    <a class="button" href="/host/{data.code}{data.task.scored ? '' : '/setup'}">Cancel</a>
  </div>
</form>
