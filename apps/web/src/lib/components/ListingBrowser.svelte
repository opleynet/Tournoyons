<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import ListingSearchBar from './ListingSearchBar.svelte';
  import ListingResults from './ListingResults.svelte';
  import { ApiError } from '../api/client';
  import { app, getApi } from '../app.svelte';
  import { listingFiltersToString, parseListingFilters } from '../services/listingFilters';
  import { loginRedirectTarget } from '../services/guards';
  import { kindLabels } from '../services/listings';
  import { todayParis } from '../services/today';
  import type { FranceGeo, ListingFilters, ListingKind, ListingWithEvent, Page } from '../types';

  let { kind, path }: { kind: ListingKind; path: string } = $props();

  const filters = $derived(parseListingFilters(page.url.searchParams, todayParis()));
  const href = (f: ListingFilters) => `${path}?${listingFiltersToString(f)}`;

  let geo = $state<FranceGeo | null>(null);
  let result = $state<Page<ListingWithEvent> | null>(null);
  let loading = $state(false);
  let error = $state<string | null>(null);
  let seq = 0;

  async function run() {
    const mine = ++seq;
    loading = true;
    error = null;
    try {
      const r = await getApi().searchListings({ ...filters, kind });
      if (mine === seq) result = r;
    } catch (e) {
      if (mine === seq) { result = null; error = e instanceof ApiError ? e.message : 'Erreur inattendue.'; }
    } finally {
      if (mine === seq) loading = false;
    }
  }

  // Une recherche à chaque changement de critères (adresse) une fois la session connue.
  $effect(() => {
    if (!app.ready) return;
    if (!app.signedIn) return;
    void listingFiltersToString(filters);
    void run();
  });
  $effect(() => {
    if (app.ready && app.signedIn && !geo) void getApi().getGeoFrance().then((g) => (geo = g)).catch(() => undefined);
  });
</script>

<svelte:head><title>{kindLabels[kind].plural} · Tournoyons</title></svelte:head>

<nav class="tabs" aria-label="Type d’annonce">
  <a href="/covoiturage" aria-current={kind === 'carpool' ? 'page' : undefined}>Covoiturages</a>
  <a href="/logement" aria-current={kind === 'housing' ? 'page' : undefined}>Hébergements</a>
</nav>

<section class="hero">
  <h1>{kind === 'carpool' ? 'Covoiturages entre joueurs' : 'Hébergements entre joueurs'}</h1>
  <p>Les annonces des membres, les plus proches en premier. Pour en proposer une, ouvrez la fiche du tournoi.</p>
  {#if app.ready && app.signedIn}
    {#key page.url.search}<ListingSearchBar {filters} {geo} onsearch={(f) => goto(href(f))} />{/key}
  {/if}
</section>

{#if !app.ready}
  <p role="status">Chargement…</p>
{:else if !app.signedIn}
  <p class="note"><a href={loginRedirectTarget(page.url.pathname, page.url.search)}>Connectez-vous</a> pour voir les annonces.</p>
{:else}
  <ListingResults {kind} {result} {loading} {error} onretry={run} pageHref={(p) => href({ ...filters, page: p })} />
{/if}

<style>
  .hero { background: var(--hero); border: 1px solid var(--border); border-radius: var(--radius-hero); padding: 40px 48px; margin-bottom: 32px; }
  h1 { font-size: clamp(28px, 5vw, 44px); margin-bottom: 12px; }
  .hero p { color: var(--muted); font-size: 17px; max-width: 640px; margin: 0 0 24px; }
  .note { color: var(--muted); }
  .tabs { display: flex; gap: 8px; margin-bottom: 16px; }
  .tabs a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; border: 1px solid var(--border); border-radius: 999px; color: var(--muted); text-decoration: none; font-weight: 600; }
  .tabs a[aria-current='page'] { background: var(--accent); color: var(--on-accent, #fff); border-color: var(--accent); }
  @media (max-width: 899px) { .hero { padding: 24px 16px; } }
</style>
