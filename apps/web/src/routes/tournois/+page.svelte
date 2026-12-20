<script lang="ts">
  import { goto, invalidateAll } from '$app/navigation';
  import SearchBar from '$lib/components/SearchBar.svelte';
  import ResultList from '$lib/components/ResultList.svelte';
  import { app } from '$lib/app.svelte';
  import { toSearchString } from '$lib/services/filters';
  import { defaultZone } from '$lib/services/zone';
  import type { SearchFilters } from '$lib/types';

  let { data } = $props();
  const href = (f: SearchFilters) => {
    const qs = toSearchString(f, true);
    return `/tournois${qs ? `?${qs}` : ''}`;
  };

  // Arrivée sans critères : on lance la recherche dans la zone du joueur (ville du profil, sinon club FFE).
  let applied = false;
  $effect(() => {
    if (applied || data.hasParams || !app.ready || !app.profile) return;
    applied = true;
    const zone = defaultZone(app.profile, data.geo);
    if (zone) goto(href({ ...data.filters, ...zone }), { replaceState: true });
  });
</script>

<svelte:head><title>Tournois d’échecs · Tournoyons</title></svelte:head>

<section class="hero">
  <h1>Trouvez votre prochain tournoi d’échecs</h1>
  <p>En France, en Europe, dans le monde. Puis partagez la route et le logement avec d’autres joueurs.</p>
  {#key data.filters}<SearchBar filters={data.filters} geo={data.geo} onsearch={(f) => goto(href(f))} />{/key}
</section>

<section class="results" aria-live="polite">
  {#if data.result}<h2>{data.result.total} tournoi{data.result.total > 1 ? 's' : ''}</h2>{/if}
  <ResultList result={data.result} error={data.error} onretry={() => invalidateAll()} pageHref={(p) => href({ ...data.filters, page: p })} />
</section>

<style>
  .hero { background: var(--hero); border: 1px solid var(--border); border-radius: var(--radius-hero); padding: 48px 56px; margin-bottom: 32px; }
  h1 { font-size: clamp(30px, 5vw, 48px); max-width: 820px; margin-bottom: 12px; }
  .hero p { color: var(--muted); font-size: 18px; max-width: 640px; margin: 0 0 28px; }
  h2 { font-size: 24px; margin-bottom: 16px; }
  @media (max-width: 899px) { .hero { padding: 24px 16px; } .hero p { font-size: 16px; } }
</style>
