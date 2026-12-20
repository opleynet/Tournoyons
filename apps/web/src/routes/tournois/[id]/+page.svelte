<script lang="ts">
  import EventDetail from '$lib/components/EventDetail.svelte';
  import ListingColumns from '$lib/components/ListingColumns.svelte';
  import { app, getApi } from '$lib/app.svelte';
  import { ApiError } from '$lib/api/client';
  import type { ListingItem } from '$lib/types';

  let { data } = $props();

  let listings = $state<ListingItem[]>([]);
  let loading = $state(false);
  let error = $state<string | null>(null);
  let loadedFor = '';

  async function load() {
    loading = true;
    error = null;
    try {
      listings = (await getApi().listListings(data.event.id)).items;
    } catch (e) {
      error = e instanceof ApiError ? e.message : 'Erreur inattendue.';
    } finally {
      loading = false;
    }
  }
  // Les annonces sont réservées aux membres : on les charge une fois la session connue.
  $effect(() => {
    if (!app.ready || !app.signedIn) return;
    const key = data.event.id;
    if (loadedFor === key) return;
    loadedFor = key;
    void load();
  });
</script>
<svelte:head><title>{data.event.name} · Tournoyons</title></svelte:head>
<p><a href="/tournois">← Retour à la recherche</a></p>
<div class="layout">
  <div class="info"><EventDetail event={data.event} /></div>
  <div class="ads">
    <ListingColumns eventId={data.event.id} {listings} signedIn={app.signedIn} ready={app.ready} {loading} {error} onretry={load} />
  </div>
</div>

<style>
  .layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: 32px; align-items: start; }
  .ads { min-width: 0; }
  @media (min-width: 1000px) { .layout { grid-template-columns: minmax(0, 4fr) minmax(0, 7fr); } }
</style>
