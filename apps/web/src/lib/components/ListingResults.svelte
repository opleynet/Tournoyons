<script lang="ts">
  import Pagination from './Pagination.svelte';
  import ListingThumb from './ListingThumb.svelte';
  import { fareLabel } from '../services/fare';
  import { formatPrice, kindLabels, listingWhen, routeLabel, seatsLabel } from '../services/listings';
  import { housingSummary, nightPriceLabel, placeLabel, thumbOf } from '../services/stay';
  import type { ListingKind, ListingWithEvent, Page } from '../types';

  let { kind, result, loading, error, onretry, pageHref }: {
    kind: ListingKind; result: Page<ListingWithEvent> | null; loading: boolean; error: string | null; onretry: () => void; pageHref: (p: number) => string;
  } = $props();
  const t = $derived(kindLabels[kind]);
  const noun = $derived(kind === 'carpool' ? ['covoiturage', 'covoiturages'] : ['hébergement', 'hébergements']);
</script>

{#if loading}
  <p role="status">Chargement…</p>
{:else if error}
  <div><p class="error" role="alert">{error}</p><button class="btn" type="button" onclick={onretry}>Réessayer</button></div>
{:else if result && result.items.length === 0}
  <p class="empty">{t.empty.replace(' pour ce tournoi', '')} Essayez d’élargir la recherche.</p>
{:else if result}
  <h2>{result.total} {result.total > 1 ? noun[1] : noun[0]}</h2>
  <ul>
    {#each result.items as l (l.id)}
      <li class:closed={l.status === 'closed'}>
        {#if l.kind === 'housing'}<ListingThumb src={thumbOf(l)} alt={`Photo de l’hébergement à ${l.city}`} />{/if}
        <div class="txt">
        <div class="top"><strong>{routeLabel(placeLabel(l.city, l.district), l.stops)}</strong>
          {#if l.status === 'closed'}<span class="chip">Clôturée</span>{/if}
          {#if l.mode === 'request'}<span class="chip">Je cherche une place</span>{/if}
        </div>
        <div class="meta">{listingWhen(l)}</div>
        {#if l.kind === 'housing' && housingSummary(l)}<div class="meta">{housingSummary(l)}</div>{/if}
        <div class="meta">{seatsLabel(l.kind, l.seats)} · <span>{l.kind === 'housing' ? nightPriceLabel(l.price_cents) : l.kind === 'carpool' && l.mode === 'offer' && l.km_cost_cents !== undefined ? fareLabel({ legs_km: l.legs_km, km_cost_cents: l.km_cost_cents, seats: l.seats }) : formatPrice(l.price_cents)}</span> · par {l.author_name || 'un membre'}</div>
        <div class="event">Tournoi : <a href={`/tournois/${l.event.id}`}>{l.event.name}</a> · {l.event.city}</div>
        <a class="btn" href={`/annonces/${l.id}`}>{t.view}<span class="sr"> à {l.city}</span></a>
        </div>
      </li>
    {/each}
  </ul>
  <Pagination page={result.page} pageSize={result.pageSize} total={result.total} href={pageHref} />
{/if}

<style>
  h2 { font-size: 24px; margin-bottom: 16px; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
  li { display: flex; gap: 16px; align-items: flex-start; padding: 16px 20px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-big); }
  .txt { display: flex; flex-direction: column; gap: 4px; flex: 1; min-width: 0; }
  li.closed { opacity: .65; }
  .top { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; overflow-wrap: anywhere; font-size: 18px; }
  .meta, .event { color: var(--muted); overflow-wrap: anywhere; }
  .event a { color: var(--accent-text); }
  .empty { color: var(--muted); padding: 24px 0; }
  .btn { align-self: flex-start; margin-top: 8px; }
</style>
