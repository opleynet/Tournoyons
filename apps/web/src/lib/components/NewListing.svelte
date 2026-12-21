<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import ListingForm from './ListingForm.svelte';
  import { app, getApi, getSupabase } from '../app.svelte';
  import { publishWithPhotos, type StorageLike } from '../services/photos';
  import { loginRedirectTarget } from '../services/guards';
  import { kindLabels } from '../services/listings';
  import type { EventItem, ListingInput, ListingKind } from '../types';

  let { kind, event }: { kind: ListingKind; event: EventItem } = $props();

  $effect(() => {
    if (app.ready && !app.signedIn) void goto(loginRedirectTarget(page.url.pathname, page.url.search), { replaceState: true });
  });

  async function create(input: ListingInput, photos: File[] = []) {
    const l = await publishWithPhotos(
      { storage: getSupabase().storage as unknown as StorageLike, userId: app.profile!.id, create: (i) => getApi().createListing(event.id, i) },
      input,
      photos,
    );
    await goto(`/annonces/${l.id}`);
  }
</script>

<svelte:head><title>{kindLabels[kind].propose} · Tournoyons</title></svelte:head>
<p><a href={`/tournois/${event.id}`}>← Retour au tournoi</a></p>
<h1>{kindLabels[kind].propose}</h1>
<p class="ctx">{event.name} · {event.city}</p>
{#if !app.ready}
  <p role="status">Chargement…</p>
{:else if app.profile?.status === 'suspended'}
  <p class="error" role="alert">Votre compte est suspendu : vous ne pouvez pas publier d’annonce.</p>
{:else if app.signedIn}
  <ListingForm {kind} {event} onsubmit={create} searchCities={(q) => getApi().searchCities(q)} previewFares={(i) => getApi().previewFares(event.id, i)} />
{/if}

<style>
  h1 { font-size: clamp(26px, 5vw, 36px); margin-bottom: 4px; }
  .ctx { color: var(--muted); margin: 0 0 20px; }
</style>
