<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import FfeImport from '$lib/components/FfeImport.svelte';
  import ImportStatusCard from '$lib/components/ImportStatusCard.svelte';
  import { app, getApi } from '$lib/app.svelte';
  import { isAdmin, loginRedirectTarget } from '$lib/services/guards';
  import type { ImportStatus } from '$lib/types';

  let status = $state<ImportStatus | null>(null);
  let error = $state('');

  const allowed = $derived(isAdmin(app.profile));

  async function load() {
    error = '';
    try { status = await getApi().adminImportStatus(); } catch { error = 'Impossible de charger l’état des tournois.'; }
  }
  $effect(() => {
    if (!app.ready) return;
    if (!app.signedIn) void goto(loginRedirectTarget(page.url.pathname, page.url.search), { replaceState: true });
    else if (allowed) void load();
  });
</script>
<svelte:head><title>Imports tournois · Tournoyons</title></svelte:head>
<h1>Imports tournois</h1>
{#if !app.ready}
  <p role="status">Chargement…</p>
{:else if app.signedIn && !allowed}
  <h2>Accès refusé</h2><p>Cette page est réservée aux administrateurs.</p>
{:else if allowed}
  <ImportStatusCard {status} {error} />
  <FfeImport run={(b) => getApi().adminImportFfe(b)} onfinish={load} />
{/if}
<style>h1{margin-bottom:20px}</style>
