<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import HistoryTabs from '$lib/components/HistoryTabs.svelte';
  import { app } from '$lib/app.svelte';
  import { loginRedirectTarget } from '$lib/services/guards';

  let { children } = $props();
  $effect(() => {
    if (app.ready && !app.signedIn) void goto(loginRedirectTarget(page.url.pathname, page.url.search), { replaceState: true });
  });
</script>

<svelte:head><title>Historique · Tournoyons</title></svelte:head>
<h1>Historique</h1>
{#if app.signedIn}
  <HistoryTabs path={page.url.pathname} />
  {@render children()}
{:else if !app.ready}
  <p role="status">Chargement…</p>
{/if}

<style>
  h1 { font-size: clamp(26px, 5vw, 36px); margin-bottom: 16px; }
</style>
