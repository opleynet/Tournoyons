<script lang="ts">
  import Pagination from './Pagination.svelte';
  import { HISTORY_TABS, historyTitle, itemStatus } from '../services/history';
  import { listingWhen } from '../services/listings';
  import { todayParis } from '../services/today';
  import type { HistoryItem, HistorySection, Page } from '../types';

  let { section, result, loading, error, onretry, pageHref, today = todayParis() }: {
    section: HistorySection; result: Page<HistoryItem> | null; loading: boolean; error: string | null;
    onretry: () => void; pageHref: (p: number) => string; today?: string;
  } = $props();
  const roleLabel = (i: HistoryItem) => (i.listing.kind === 'housing' ? (i.role === 'author' ? 'Hébergeur' : 'Invité') : i.role === 'author' ? 'Conducteur' : 'Passager');
  const tab = $derived(HISTORY_TABS.find((t) => t.section === section)!);
</script>

{#if loading}
  <p role="status">Chargement…</p>
{:else if error}
  <div><p class="error" role="alert">{error}</p><button class="btn" type="button" onclick={onretry}>Réessayer</button></div>
{:else if result && result.items.length === 0}
  <p class="empty">{tab.empty} <a href="/tournois">Voir les tournois</a></p>
{:else if result}
  <h2>{result.total} {result.total > 1 ? tab.noun[1] : tab.noun[0]}</h2>
  <ul>
    {#each result.items as i (`${i.listing.id}:${i.request?.id ?? i.reply?.id ?? ''}`)}
      <li>
        <div class="top">
          <strong>{historyTitle(i.listing)}</strong>
          <span class="tag">{itemStatus(i, today)}</span>
          {#if i.role}<span class="tag">{roleLabel(i)}</span>{/if}
        </div>
        <div class="meta">{listingWhen({ ...i.listing, depart_time: null })}</div>
        {#if i.request && i.listing.kind === 'carpool'}<div class="meta">Je monte à {i.request.city}</div>{/if}
        {#if i.reply}<p class="reply">{i.reply.body}</p>{/if}
        <div class="event">Tournoi : <a href={`/tournois/${i.event.id}`}>{i.event.name}</a> · {i.event.city}</div>
        <a class="btn" href={`/annonces/${i.listing.id}`}>Voir l’annonce<span class="sr"> à {i.listing.city}</span></a>
      </li>
    {/each}
  </ul>
  <Pagination page={result.page} pageSize={result.pageSize} total={result.total} href={pageHref} />
{/if}

<style>
  h2 { font-size: 24px; margin-bottom: 16px; }
  ul { list-style: none; padding: 0; display: flex; flex-direction: column; gap: 12px; margin: 0 0 24px; }
  li { padding: 16px; border: 1px solid var(--border); border-radius: 12px; display: flex; flex-direction: column; gap: 6px; align-items: flex-start; }
  .top { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .tag { font-size: 13px; padding: 2px 10px; border: 1px solid var(--border); border-radius: 999px; color: var(--muted); }
  .meta, .event { color: var(--muted); font-size: 15px; }
  .reply { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
  .empty { color: var(--muted); }
</style>
