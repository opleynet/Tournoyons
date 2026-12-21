<script lang="ts">
  import { loginRedirectTarget } from '../services/guards';
  import ListingThumb from './ListingThumb.svelte';
  import { fareLabel } from '../services/fare';
  import { formatPrice, kindLabels, listingWhen, routeLabel, seatsLabel } from '../services/listings';
  import { housingSummary, nightPriceLabel, placeLabel, thumbOf } from '../services/stay';
  import type { ListingItem, ListingKind } from '../types';

  let { eventId, listings, signedIn, ready, loading, error, onretry }: {
    eventId: string; listings: ListingItem[]; signedIn: boolean; ready: boolean; loading: boolean; error: string | null; onretry: () => void;
  } = $props();

  const columns: { kind: ListingKind; slug: string }[] = [
    { kind: 'carpool', slug: 'covoiturage' },
    { kind: 'housing', slug: 'hebergement' },
  ];
  const of = (k: ListingKind) => listings.filter((l) => l.kind === k);
  const back = $derived(loginRedirectTarget(`/tournois/${eventId}`, ''));
</script>

{#if ready && !signedIn}
  <p class="note"><a href={back}>Connectez-vous</a> pour voir et proposer des annonces.</p>
{:else if loading}
  <p role="status">Chargement…</p>
{:else if error}
  <div><p class="error" role="alert">{error}</p><button class="btn" type="button" onclick={onretry}>Réessayer</button></div>
{/if}

<div class="cols">
  {#each columns as col (col.kind)}
    {@const items = of(col.kind)}
    {@const t = kindLabels[col.kind]}
    <section aria-labelledby={`h-${col.kind}`}>
      <h2 id={`h-${col.kind}`}>{t.plural} ({items.length})</h2>
      {#if ready && signedIn}
        <a class="btn primary" href={`/tournois/${eventId}/${col.slug}/nouveau`}>{t.propose}</a>
        {#if !loading && !error}
          {#if items.length === 0}
            <p class="note">{t.empty}</p>
          {:else}
            <ul>
              {#each items as l (l.id)}
                <li class:closed={l.status === 'closed'}>
                  {#if l.kind === 'housing'}<ListingThumb wide src={thumbOf(l)} alt={`Photo de l’hébergement à ${l.city}`} />{/if}
                  <div class="top"><strong>{routeLabel(placeLabel(l.city, l.district), l.stops)}</strong>
                    {#if l.status === 'closed'}<span class="chip">Clôturée</span>{/if}
                    {#if l.mode === 'request'}<span class="chip">Je cherche une place</span>{/if}
                  </div>
                  <div class="meta">{listingWhen(l)}</div>
                  {#if l.kind === 'housing' && housingSummary(l)}<div class="meta">{housingSummary(l)}</div>{/if}
                  <div class="meta">{seatsLabel(l.kind, l.seats)} · <span>{l.kind === 'housing' ? nightPriceLabel(l.price_cents) : l.kind === 'carpool' && l.mode === 'offer' && l.km_cost_cents !== undefined ? fareLabel({ legs_km: l.legs_km, km_cost_cents: l.km_cost_cents, seats: l.seats }) : formatPrice(l.price_cents)}</span></div>
                  <div class="who">par {l.author_name || 'un membre'}</div>
                  <a class="btn" href={`/annonces/${l.id}`}>{t.view}<span class="sr"> à {l.city}</span></a>
                </li>
              {/each}
            </ul>
          {/if}
        {/if}
      {/if}
    </section>
  {/each}
</div>

<style>
  .note { margin: 0 0 12px; }
  .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: start; }
  section { display: flex; flex-direction: column; gap: 12px; min-width: 0; padding: 16px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-big); }
  h2 { font-size: 18px; }
  .btn { align-self: stretch; text-align: center; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
  li { display: flex; flex-direction: column; gap: 4px; padding: 12px; border: 1px solid var(--border); border-radius: var(--radius-btn, 10px); }
  li.closed { opacity: .65; }
  .top { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; overflow-wrap: anywhere; }
  .meta { color: var(--muted); font-size: 14px; }
  .who { color: var(--muted); font-size: 13px; overflow-wrap: anywhere; }
  .note { color: var(--muted); margin: 0; }
  @media (max-width: 599px) { .cols { grid-template-columns: 1fr; } }
</style>
