<script lang="ts">
  import type { Snippet } from "svelte";

  // A dialog that asks before something is removed or ended. Open it with a
  // button that has commandfor={id} and command="show-modal". It closes with
  // its second button, the Escape key or a tap outside it.
  interface Props {
    id: string;
    title: string;
    /** The form action that does it. */
    action: string;
    /** Hidden fields sent with the action. */
    fields?: Record<string, string | number>;
    /** The words on the button that does it, and on the one that does not. */
    confirm: string;
    keep?: string;
    /** What will happen, in a sentence or two. */
    children: Snippet;
  }

  let { id, title, action, fields = {}, confirm, keep = "Cancel", children }: Props = $props();
</script>

<dialog {id} aria-labelledby="{id}-title" closedby="any">
  <h2 id="{id}-title">{title}</h2>
  {@render children()}
  <div class="actions">
    <form method="POST" {action}>
      {#each Object.entries(fields) as [name, value] (name)}
        <input type="hidden" {name} {value} />
      {/each}
      <button type="submit">{confirm}</button>
    </form>
    <button type="button" class="quiet" commandfor={id} command="close">{keep}</button>
  </div>
</dialog>
