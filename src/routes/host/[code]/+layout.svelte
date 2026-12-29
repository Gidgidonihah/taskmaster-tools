<script lang="ts">
  import { page } from "$app/state";
  import type { LayoutProps } from "./$types";

  let { data, children }: LayoutProps = $props();

  // What the last change was, for the message under the header. The word comes
  // from the address, so only the words listed here are shown.
  const DONE: Record<string, string> = {
    scored: "The scores are saved.",
    "scores-changed": "The task is changed.",
    "task-deleted": "The task is deleted.",
    "task-added": "The task is added.",
    "task-renamed": "The task is renamed.",
    "task-removed": "The task is removed.",
    "player-added": "The player is added.",
    "player-changed": "The player is changed.",
    "player-removed": "The player is removed.",
    ended: "The game has ended.",
    reopened: "The game is open again.",
    hidden: "The scoreboard now hides the scores.",
    shown: "The scoreboard shows the scores again.",
    "sounds-saved": "The sounds are saved.",
  };
  const done = $derived(DONE[page.url.searchParams.get("did") ?? ""]);
  const base = $derived(`/host/${data.code}`);
</script>

<header class="game">
  <p class="crumb"><a href="/host">All your games</a></p>
  <h1>{data.name}</h1>
  <div class="share">
    <span class="code"><span class="sr">Game code</span> {data.code}</span>
    <a href="/{data.code}">Open the scoreboard</a>
    <button type="button" class="quiet" commandfor="qr" command="show-modal">Show QR code</button>
  </div>
  <nav aria-label="Game">
    <a href={base} aria-current={page.url.pathname === base ? "page" : undefined}>Score</a>
    <a
      href="{base}/setup"
      aria-current={page.url.pathname === `${base}/setup` ? "page" : undefined}
    >
      Setup
    </a>
  </nav>
</header>

<!-- A screen reader reads this when the page comes back after a change. -->
<div role="status">
  {#if done}<p class="done">{done}</p>{/if}
</div>

{#if data.ended}
  <p class="done">
    This game ended on {data.ended}. Nothing in it can change until it is reopened.
  </p>
{/if}

{@render children()}

<dialog id="qr" aria-labelledby="qr-title" closedby="any">
  <h2 id="qr-title">Watch the scoreboard</h2>
  <img src="/{data.code}/qr.svg" alt="QR code for the scoreboard" width="256" height="256" />
  <p class="big-code">{data.code}</p>
  <p class="hint">{data.scoreboard}</p>
  <div class="actions">
    <button type="button" class="quiet" commandfor="qr" command="close">Close</button>
  </div>
</dialog>

<style>
  .crumb {
    margin: var(--s3) 0 var(--s1);
    font-size: var(--t-small);
  }

  .share {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--s3);
    margin: var(--s3) 0 var(--s4);
  }

  nav {
    display: flex;
    gap: var(--s1);
    border-bottom: 2px solid var(--rule);
  }

  nav a {
    display: flex;
    align-items: center;
    min-height: var(--target);
    margin-bottom: -2px;
    padding: 0 var(--s4);
    border-bottom: 3px solid transparent;
    color: var(--muted);
    font-weight: 600;
    text-decoration: none;
  }

  nav a[aria-current] {
    border-color: var(--accent);
    color: var(--ink);
  }

  #qr {
    text-align: center;
  }

  #qr img {
    width: min(16rem, 100%);
    height: auto;
    margin: var(--s2) auto;
  }

  .big-code {
    margin: 0;
    font:
      700 3rem ui-monospace,
      Menlo,
      monospace;
    letter-spacing: 0.2em;
  }

  #qr .actions {
    justify-content: center;
  }
</style>
