<script lang="ts">
  import "../app.css";
  import type { LayoutProps } from "./$types";

  let { children }: LayoutProps = $props();
</script>

<header class="topbar">
  <a href="/" class="brand">TM-Tools</a>
</header>

<main>
  {@render children()}
</main>
