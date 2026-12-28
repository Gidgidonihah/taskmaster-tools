<script lang="ts">
  // A player's picture, or their first letter on one of five colors. It is
  // decoration: the name is always next to it.
  interface Props {
    player: { id: number; name: string; picture: string | null };
    small?: boolean;
  }

  let { player, small = false }: Props = $props();
</script>

{#if player.picture}
  <img class={["avatar", { small }]} src={player.picture} alt="" />
{:else}
  <span class={["avatar", `color-${player.id % 5}`, { small }]} aria-hidden="true">
    {player.name.slice(0, 1).toUpperCase()}
  </span>
{/if}

<style>
  .avatar {
    display: grid;
    flex: none;
    place-items: center;
    width: var(--target);
    height: var(--target);
    border-radius: 50%;
    object-fit: cover;
    color: #fff;
    font-weight: 700;
  }

  .small {
    width: 2rem;
    height: 2rem;
    font-size: var(--t-small);
  }

  .color-0 {
    background: #8a4b12;
  }

  .color-1 {
    background: #1f5f7a;
  }

  .color-2 {
    background: #5a3d8a;
  }

  .color-3 {
    background: #2f6b3c;
  }

  .color-4 {
    background: #8a2f5b;
  }
</style>
