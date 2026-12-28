<script lang="ts">
  import "../app.css";
  import type { LayoutProps } from "./$types";

  let { children }: LayoutProps = $props();
</script>

<header>
  <a href="/">TM-Tools</a>
</header>

<main>
  {@render children()}
</main>
