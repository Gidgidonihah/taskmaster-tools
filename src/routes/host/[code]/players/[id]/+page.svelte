<script lang="ts">
  import Avatar from "#lib/Avatar.svelte";
  import Field from "#lib/Field.svelte";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();
  const problems = $derived((form?.problems ?? {}) as Record<string, string>);
</script>

<svelte:head>
  <title>Edit {data.player.name} · {data.name} · Taskmaster Tools</title>
</svelte:head>

<form method="POST" enctype="multipart/form-data" class="card narrow">
  <h2><Avatar player={data.player} /> Edit {data.player.name}</h2>
  <Field
    label="Name"
    name="name"
    defaultValue={form?.values.name ?? data.player.name}
    problem={problems.name}
    required
    maxlength={40}
    autocomplete="off"
  />
  {#if data.uploads}
    <Field
      label="New picture (optional)"
      name="picture"
      type="file"
      accept="image/*"
      problem={problems.picture}
    />
  {/if}
  <div class="actions">
    <button type="submit">Save changes</button>
    <a class="button" href="/host/{data.code}/setup">Cancel</a>
  </div>
</form>

<style>
  h2 {
    display: flex;
    align-items: center;
    gap: var(--s3);
  }
</style>
