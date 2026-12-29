<script lang="ts">
  import { flip } from "svelte/animate";
  import { cubicInOut } from "svelte/easing";
  import { prefersReducedMotion } from "svelte/motion";
  import Avatar from "#lib/Avatar.svelte";
  import Stopwatch from "#lib/Stopwatch.svelte";
  import Total from "#lib/Total.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const RETRY_MS = 3000;

  // The game as the server last sent it. Undefined before the first event, null for a deleted game.
  let live = $state<PageProps["data"]["board"] | null>();
  const board = $derived(live === undefined ? data.board : live);
  const people = $derived(board?.players ?? []);
  // Highest first, for everything that is read and not watched.
  const standings = $derived(people.toReversed());
  const winners = $derived(standings.filter((player) => player.top));
  const others = $derived(standings.filter((player) => !player.top));
  const spoken = $derived(
    board?.hidden
      ? "The scores are hidden."
      : standings.map((player) => `${player.name} ${player.total}`).join(", "),
  );

  // Sound is on unless someone turns it off here. A browser plays none until
  // the page is touched, so the first tap or key anywhere starts it. One sound
  // plays at a time.
  let audio = $state<AudioContext>();
  // Whether the browser lets the sound out yet.
  let allowed = $state(false);
  let gain: GainNode | undefined;
  let sounding: AudioBufferSourceNode | undefined;
  // The file that is playing, which the tests read.
  let playing = $state("");
  const buffers = new Map<string, Promise<AudioBuffer>>();

  function quiet() {
    sounding?.stop();
    sounding = undefined;
    playing = "";
  }

  function soundOn() {
    const context = new AudioContext();
    gain = context.createGain();
    gain.connect(context.destination);
    context.onstatechange = () => {
      if (audio === context) allowed = context.state === "running";
    };
    allowed = context.state === "running";
    audio = context;
  }

  function soundOff() {
    quiet();
    audio?.close();
    audio = undefined;
    allowed = false;
  }

  function toggleSound() {
    if (!audio) soundOn();
    else if (allowed) soundOff();
    else audio.resume();
  }

  $effect(() => {
    if (!data.board.sounds) return;
    soundOn();
    // The buttons in the corner decide for themselves.
    const touched = (event: Event) => {
      if (!(event.target as Element).closest?.(".controls")) audio?.resume();
    };
    document.addEventListener("pointerdown", touched);
    document.addEventListener("keydown", touched);
    return () => {
      document.removeEventListener("pointerdown", touched);
      document.removeEventListener("keydown", touched);
      soundOff();
    };
  });

  async function play(file: string) {
    const context = audio;
    if (!context || !gain || context.state !== "running") return;
    if (!buffers.has(file)) {
      buffers.set(
        file,
        fetch(`/show/sounds/${encodeURIComponent(file)}`)
          .then((answer) => answer.arrayBuffer())
          .then((bytes) => context.decodeAudioData(bytes)),
      );
    }
    const buffer = await buffers.get(file);
    if (!buffer || audio !== context) return;
    quiet();
    const next = context.createBufferSource();
    next.buffer = buffer;
    next.connect(gain);
    next.onended = () => {
      if (sounding === next) quiet();
    };
    next.start();
    sounding = next;
    playing = file;
  }

  $effect(() => {
    if (audio && gain && board) gain.gain.value = board.volume / 100;
  });

  // A countdown's sound plays here when the time is up, and not on a board opened after that.
  $effect(() => {
    const watch = board?.stopwatch;
    const file = board?.finishSound;
    if (!board || !watch || !file || watch.startedAt === null || watch.countdown === null) return;
    const left = watch.countdown - watch.ms - (board.now - watch.startedAt);
    if (left <= 0) return;
    const timer = setTimeout(() => play(file).catch(() => buffers.delete(file)), left);
    return () => clearTimeout(timer);
  });

  // Safari on older iPads has the prefixed names only. An iPhone has neither.
  type Prefixed = { webkitRequestFullscreen?: () => void };
  type PrefixedDocument = { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
  let canFill = $state(false);
  $effect(() => {
    const page = document.documentElement as HTMLElement & Prefixed;
    canFill = !!(page.requestFullscreen ?? page.webkitRequestFullscreen);
  });

  function toggleFullScreen() {
    const page = document.documentElement as HTMLElement & Prefixed;
    const all = document as Document & PrefixedDocument;
    const change = (all.fullscreenElement ?? all.webkitFullscreenElement)
      ? (all.exitFullscreen ?? all.webkitExitFullscreen)?.call(all)
      : (page.requestFullscreen ?? page.webkitRequestFullscreen)?.call(page);
    // A browser may refuse, and nothing is lost.
    Promise.resolve(change).catch(() => {});
  }

  $effect(() => {
    const address = `/${data.board.code}/events`;
    let source: EventSource;
    let retry: ReturnType<typeof setTimeout>;
    const connect = () => {
      source = new EventSource(address);
      source.onmessage = (event) => {
        live = JSON.parse(event.data);
      };
      source.addEventListener("sound", (event) => {
        const { file, stop } = JSON.parse(event.data);
        if (stop) quiet();
        else play(file).catch(() => buffers.delete(file));
      });
      // A browser connects again by itself after a dropped connection. It gives
      // up after an error answer, which a proxy sends while the server restarts.
      source.onerror = () => {
        if (source.readyState === EventSource.CLOSED) retry = setTimeout(connect, RETRY_MS);
      };
    };
    // A tablet that slept can hold a dead connection without knowing it.
    const wake = () => {
      if (document.visibilityState !== "visible") return;
      clearTimeout(retry);
      source.close();
      connect();
    };
    connect();
    document.addEventListener("visibilitychange", wake);
    return () => {
      document.removeEventListener("visibilitychange", wake);
      clearTimeout(retry);
      source.close();
    };
  });

  // The winner opens when the game ends, and again for each end after a reopening.
  let winner = $state<HTMLDialogElement>();
  let dismissed = $state(false);
  const ended = $derived(board?.ended ?? false);
  $effect(() => {
    if (!ended) dismissed = false;
  });
  $effect(() => {
    if (!winner) return;
    if (ended && !dismissed) {
      if (!winner.open) winner.showModal();
    } else if (winner.open) {
      winner.close();
    }
  });

  // Copying needs https or localhost.
  let canCopy = $state(false);
  let copied = $state(false);
  $effect(() => {
    canCopy = !!navigator.clipboard;
  });
</script>

<svelte:head>
  <title>{data.board.name} · Taskmaster Tools</title>
  <!-- Added to an iPad's home screen, the scoreboard opens without the browser's bars. -->
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="mobile-web-app-capable" content="yes" />
  {#if data.board.themed}
    <link rel="apple-touch-icon" href="/show/theme/favicon/apple-touch-icon.png" />
  {/if}
</svelte:head>

<main class={["board", { themed: data.board.themed }]} data-playing={playing || undefined}>
  {#if board}
    <h1 class="sr">{board.name}</h1>
    <p class="sr" role="status">{spoken}</p>
    {#if people.length === 0}
      <p class="sr">There are no players yet.</p>
    {/if}

    <ul class="players">
      {#each people as player (player.id)}
        <li
          class={["player", { leader: player.top && others.length > 0 }]}
          animate:flip={{ duration: prefersReducedMotion.current ? 0 : 1500, easing: cubicInOut }}
        >
          <div class="frame">
            {#if player.picture}
              <img src={player.picture} alt={player.name} />
            {:else}
              <span class="name">{player.name}</span>
            {/if}
          </div>
          <p class="seal"><Total value={player.total} /></p>
        </li>
      {/each}
    </ul>

    {#if board.stopwatch.startedAt !== null || board.stopwatch.ms > 0}
      <p class="watch"><Stopwatch {...board.stopwatch} now={board.now} /></p>
    {/if}

    {#if audio && !allowed}
      <p class="tap">Tap the screen for sound</p>
    {/if}

    <div class="controls">
      {#if board.sounds}
        <button
          type="button"
          aria-label={audio && allowed ? "Turn sound off" : "Turn sound on"}
          onclick={toggleSound}
        >
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <path d="M3 9v6h4l5 5V4L7 9z" />
            {#if audio && allowed}
              <path class="line" d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" />
            {:else}
              <path class="line" d="m16 9 5 6m0-6-5 6" />
            {/if}
          </svg>
        </button>
      {/if}
      {#if canFill}
        <button type="button" aria-label="Full screen" onclick={toggleFullScreen}>
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <path d="M4 9V4h5v2H6v3zm11-5h5v5h-2V6h-3zM4 15h2v3h3v2H4zm14 0h2v5h-5v-2h3z" />
          </svg>
        </button>
      {/if}
      <button type="button" commandfor="share" command="show-modal" aria-label="Show the QR code">
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
          <path
            d="M3 3h8v8H3zm2 2v4h4V5zm8-2h8v8h-8zm2 2v4h4V5zM3 13h8v8H3zm2 2v4h4v-4zm8-2h3v3h-3zm5 0h3v3h-3zm-5 5h3v3h-3zm5 0h3v3h-3z"
          />
        </svg>
      </button>
      {#if ended}
        <button type="button" aria-label="Show the winner" onclick={() => (dismissed = false)}>
          <span aria-hidden="true">🏆</span>
        </button>
      {/if}
    </div>

    <dialog
      class="winner"
      id="winner"
      aria-labelledby="winner-title"
      closedby="any"
      bind:this={winner}
      onclose={() => (dismissed = ended)}
    >
      <h2 id="winner-title">
        {#if winners.length === 0}
          The game has ended
        {:else}
          <span aria-hidden="true">🏆</span>
          {winners.length > 1 ? "WINNERS!" : "WINNER!"}
          <span aria-hidden="true">🏆</span>
        {/if}
      </h2>
      <ul class={["winners", { shared: winners.length > 1 }]}>
        {#each winners as player (player.id)}
          <li>
            <Avatar {player} />
            <span class="name">{player.name}</span>
            <span class="seal"><span class="sr">with</span> {player.total}</span>
          </li>
        {/each}
      </ul>
      {#if others.length > 0}
        <ul class="others">
          {#each others as player (player.id)}
            <li>
              <Avatar {player} />
              <span class="name">{player.name}</span>
              <strong>{player.total}</strong>
            </li>
          {/each}
        </ul>
      {/if}
      <div class="actions">
        <button type="button" commandfor="details" command="show-modal">View game details</button>
        <button type="button" class="quiet" commandfor="winner" command="close">Close</button>
      </div>
    </dialog>

    <dialog id="details" aria-labelledby="details-title" closedby="any">
      <h2 id="details-title">Game details</h2>
      {#if board.tasks.length === 0}
        <p>No task was scored.</p>
      {:else}
        <div class="scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Task</th>
                {#each standings as player (player.id)}
                  <th scope="col">{player.name}</th>
                {/each}
              </tr>
            </thead>
            <tbody>
              {#each board.tasks as task (task.id)}
                <tr>
                  <th scope="row">{task.title}</th>
                  {#each standings as player (player.id)}
                    <td>{task.points[player.id] ?? "–"}</td>
                  {/each}
                </tr>
              {/each}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                {#each standings as player (player.id)}
                  <td>{player.total}</td>
                {/each}
              </tr>
            </tfoot>
          </table>
        </div>
      {/if}
      <div class="actions">
        <button type="button" class="quiet" commandfor="details" command="close">Close</button>
      </div>
    </dialog>

    <dialog id="share" aria-labelledby="share-title" closedby="any">
      <h2 id="share-title">Watch this scoreboard</h2>
      <img src="/{board.code}/qr.svg" alt="QR code for this scoreboard" width="256" height="256" />
      <p class="link">{data.link}</p>
      <div class="actions">
        {#if canCopy}
          <button
            type="button"
            onclick={() => navigator.clipboard.writeText(data.link).then(() => (copied = true))}
          >
            {copied ? "Copied" : "Copy link"}
          </button>
        {/if}
        <button type="button" class="quiet" commandfor="share" command="close">Close</button>
      </div>
    </dialog>
  {:else}
    <p class="gone">This game was deleted.</p>
  {/if}
</main>

<style>
  /*
    With the files of material/theme the board has the show's look, carried
    over from the old scoreboard: the rules under .themed. Without them it is
    plain: a dark wall, painted frames, red discs and the system's font.
    Sizes inside a player are in cqw, hundredths of the player's width, so that
    a crowded row shrinks as a whole. A player is 205 pixels wide at full size.
  */
  @font-face {
    font-family: "Veteran Typewriter";
    src:
      url("/show/theme/fonts/veteran_typewriter-webfont.woff2") format("woff2"),
      url("/show/theme/fonts/veteran_typewriter-webfont.woff") format("woff");
  }

  .board {
    position: fixed;
    inset: 0;
    overflow: auto;
    padding: 20px;
    background: radial-gradient(ellipse at top, #4a4038, #1f1b17);
    font-family: system-ui, sans-serif;
  }

  .themed {
    background: #2b2620 url("/show/theme/background.jpg") center / cover;
    font-family: "Veteran Typewriter", "Courier New", monospace;
  }

  .players {
    display: flex;
    justify-content: center;
    width: min(1400px, 100%);
    margin: 0 auto;
    padding: 0;
    list-style: none;
  }

  /* Seven players do not fit the old board's width at full size. */
  .players:has(.player:nth-child(7)) {
    width: 100%;
  }

  .player {
    container-type: inline-size;
    flex: 0 1 205px;
    min-width: 0;
    margin: 32px auto;
  }

  .frame {
    position: relative;
    aspect-ratio: 205 / 250;
    margin-bottom: 12.2cqw;
    filter: drop-shadow(7.3cqw 7.3cqw 1.5cqw rgb(0 0 0 / 40%));
    transition: transform 0.5s cubic-bezier(0.4, 0, 0.2, 1);
  }

  /* Narrower than the show's frame, whose picture has a clear edge, so that two leaders side by side do not touch. */
  :where(.board:not(.themed)) .frame {
    margin-inline: 6cqw;
    border: 7cqw ridge #c9a227;
  }

  .themed .frame::before {
    position: absolute;
    inset: 0;
    z-index: 1;
    background: url("/show/theme/frame.png") center / cover no-repeat;
    content: "";
  }

  .leader {
    position: relative;
    z-index: 1;
  }

  .leader .frame {
    transform: scale(1.2);
  }

  .frame img,
  .frame .name {
    position: absolute;
    inset: 13.2% 16.1%;
    background: #fff;
  }

  .frame img {
    width: 67.8%;
    height: 73.6%;
    object-fit: cover;
  }

  .board:not(.themed) .frame :is(img, .name) {
    inset: 0;
    width: 100%;
    height: 100%;
  }

  /* A player without a picture is shown by name. */
  .frame .name {
    display: grid;
    place-items: center;
    padding: 2cqw;
    overflow: hidden;
    color: #2c3e50;
    font-size: 15cqw;
    line-height: 1.1;
    text-align: center;
    overflow-wrap: anywhere;
  }

  .seal {
    display: grid;
    place-items: center;
    background: radial-gradient(circle closest-side, #9b2226 88%, transparent 90%);
    color: #fff;
    font-weight: bold;
    line-height: 1;
  }

  /* The red disc stays behind the seal's picture, so the white digits always have their contrast. */
  .themed .seal {
    background:
      url("/show/theme/seal.png") center / contain no-repeat,
      radial-gradient(closest-side, #9b2226 70%, transparent 72%);
  }

  .player .seal {
    height: 63.4cqw;
    margin: 0;
    padding: 2.4cqw 0 0 4.9cqw;
    font-size: 23.4cqw;
  }

  .controls {
    position: fixed;
    bottom: 10px;
    left: 10px;
    display: flex;
    gap: 10px;
  }

  .controls button {
    display: grid;
    place-items: center;
    width: var(--target);
    padding: 0;
    border-radius: 50%;
    background: transparent;
    color: #fff;
    font-size: 20px;
    opacity: 0.5;
  }

  .controls button:is(:hover, :focus-visible) {
    background: rgb(0 0 0 / 40%);
    opacity: 1;
  }

  .controls svg {
    fill: currentcolor;
  }

  .controls .line {
    fill: none;
    stroke: currentcolor;
    stroke-width: 2;
    stroke-linecap: round;
  }

  .tap {
    position: fixed;
    bottom: 64px;
    left: 10px;
    margin: 0;
    padding: 4px 12px;
    border-radius: 999px;
    background: rgb(0 0 0 / 70%);
    color: #fff;
    font-family: system-ui, sans-serif;
  }

  .watch {
    position: fixed;
    bottom: 8vh;
    left: 50%;
    margin: 0;
    padding: 0 0.3em;
    border-radius: 0.1em;
    background: rgb(0 0 0 / 60%);
    color: #fff;
    font-size: clamp(48px, 12vw, 220px);
    line-height: 1.2;
    translate: -50%;
  }

  .gone {
    margin: 30vh auto 0;
    width: fit-content;
    padding: var(--s4) var(--s5);
    background: #fff;
  }

  /* The winner covers the board. */
  .winner {
    width: 100vw;
    max-width: none;
    height: 100vh;
    max-height: none;
    padding: 3vh 20px;
    border: 0;
    border-radius: 0;
    background: radial-gradient(ellipse at center, rgb(255 215 0 / 90%), rgb(255 140 0 / 90%));
    font-family: inherit;
    text-align: center;
  }

  .winner[open] {
    animation: appear 0.5s ease;
  }

  .winner h2 {
    margin: 0 0 3vh;
    color: #fff;
    font-family: inherit;
    font-size: min(72px, 8vh);
    text-shadow: 3px 3px 6px rgb(0 0 0 / 30%);
    animation: pulse 2s ease infinite;
  }

  .winners,
  .others {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 20px;
    margin: 0 0 3vh;
    padding: 0;
    list-style: none;
  }

  .winners {
    --picture: min(300px, 28vh);
    animation: zoom 0.5s ease;
  }

  .winners.shared {
    --picture: min(200px, 22vh);
  }

  .winners li {
    display: grid;
    justify-items: center;
    gap: 1.5vh;
    padding: 3vh 30px;
    border-radius: 20px;
    background: #fff;
    box-shadow: 0 10px 30px rgb(0 0 0 / 30%);
  }

  .winners :global(.avatar) {
    width: var(--picture);
    height: var(--picture);
    border: 10px solid #ffd700;
    box-shadow: 0 5px 15px rgb(0 0 0 / 30%);
    font-size: calc(var(--picture) / 2);
  }

  .winners .name {
    color: #2c3e50;
    font-size: min(48px, 6vh);
  }

  .winners .seal {
    width: min(130px, 14vh);
    height: min(130px, 14vh);
    font-size: min(48px, 5.5vh);
  }

  .others li {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 16px 6px 6px;
    border-radius: 999px;
    background: #fff;
    color: #2c3e50;
    font-size: 22px;
  }

  .winner .actions {
    justify-content: center;
    font-family: system-ui, sans-serif;
  }

  .winner .quiet {
    background: #fff;
  }

  @keyframes appear {
    from {
      opacity: 0;
    }
  }

  @keyframes zoom {
    from {
      transform: scale(0);
    }
  }

  @keyframes pulse {
    50% {
      transform: scale(1.1);
    }
  }

  #details,
  #share {
    font-family: system-ui, sans-serif;
  }

  #details {
    width: min(60rem, calc(100vw - 2rem));
  }

  .scroll {
    overflow-x: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-variant-numeric: tabular-nums;
  }

  th,
  td {
    padding: var(--s2) var(--s3);
    border-bottom: 1px solid var(--rule);
    text-align: right;
  }

  th:first-child {
    text-align: left;
  }

  tfoot :is(th, td) {
    border-bottom: 0;
    font-weight: 700;
  }

  #share {
    text-align: center;
  }

  #share img {
    width: min(16rem, 100%);
    height: auto;
    margin: var(--s2) auto;
  }

  .link {
    overflow-wrap: anywhere;
    user-select: all;
  }

  #share .actions {
    justify-content: center;
  }

  /* A phone shows three players in a row. */
  @media (max-width: 768px) {
    .players {
      flex-wrap: wrap;
    }

    .player {
      flex-basis: 28%;
      margin: 16px auto;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .frame {
      transition: none;
    }

    .winner[open],
    .winner h2,
    .winners {
      animation: none;
    }
  }
</style>
