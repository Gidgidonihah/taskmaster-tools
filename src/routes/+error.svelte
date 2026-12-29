<script lang="ts">
  import { page } from "$app/state";
</script>

<svelte:head>
  <title>{page.error?.message ?? "Something went wrong"} · Taskmaster Tools</title>
</svelte:head>

<h1>{page.error?.message ?? "Something went wrong"}</h1>
<p><a href="/">Go to the start</a></p>
