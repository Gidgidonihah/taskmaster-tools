<script lang="ts">
  import type { HTMLInputAttributes } from "svelte/elements";

  // Pass a starting value as defaultValue. A value would replace what a person
  // typed before the page finished loading.
  interface Props extends HTMLInputAttributes {
    label: string;
    name: string;
    /** Shown under the label, to say what to enter. */
    hint?: string;
    /** What is wrong with the value, after the form was sent. */
    problem?: string;
  }

  let { label, name, hint, problem, ...rest }: Props = $props();
  const id = $props.id();
  const describedBy = $derived(
    [hint && `${id}-hint`, problem && `${id}-problem`].filter(Boolean).join(" ") || undefined,
  );
</script>

<div class="field">
  <label for={id}>{label}</label>
  {#if hint}<p id="{id}-hint" class="hint">{hint}</p>{/if}
  <input
    {id}
    {name}
    aria-invalid={problem ? "true" : undefined}
    aria-describedby={describedBy}
    {...rest}
  />
  {#if problem}<p id="{id}-problem" class="problem">{problem}</p>{/if}
</div>
