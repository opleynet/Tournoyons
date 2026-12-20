<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import FfeImport from '$lib/components/FfeImport.svelte';
  import { app, getApi } from '$lib/app.svelte';
  import { isAdmin, loginRedirectTarget } from '$lib/services/guards';

  const allowed = $derived(isAdmin(app.profile));
  $effect(() => {
    if (app.ready && !app.signedIn) void goto(loginRedirectTarget(page.url.pathname, page.url.search), { replaceState: true });
  });
</script>
<svelte:head><title>Import FFE · Tournoyons</title></svelte:head>
<h1>Import des tournois FFE</h1>
{#if !app.ready}
  <p role="status">Chargement…</p>
{:else if app.signedIn && !allowed}
  <h2>Accès refusé</h2><p>Cette page est réservée aux administrateurs.</p>
{:else if allowed}
  <FfeImport run={(b) => getApi().adminImportFfe(b)} />
{/if}
<style>h1{margin-bottom:20px}</style>
