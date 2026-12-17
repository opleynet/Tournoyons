<script lang="ts">
  import { cadenceLabel, dayAndMonth } from '../services/format';
  import type { EventItem, Page } from '../types';

  let { result, error, onretry, pageHref }: {
    result: Page<EventItem> | null; error: string | null; onretry: () => void; pageHref: (page: number) => string;
  } = $props();

  const hasPrev = $derived(!!result && result.page > 1);
  const hasNext = $derived(!!result && result.page * result.pageSize < result.total);
</script>

{#if error}
  <div class="box"><p class="error" role="alert">{error}</p><button class="btn" type="button" onclick={onretry}>Réessayer</button></div>
{:else if result && result.items.length === 0}
  <p class="empty">Aucun tournoi ne correspond à votre recherche.</p>
{:else if result}
  <ol>
    {#each result.items as e (e.id)}
      {@const d = dayAndMonth(e.start_date)}
      <li>
        <div class="date"><span class="day">{d.day}</span><span class="month">{d.month}</span></div>
        <div class="main">
          <h3>{e.name}</h3>
          <div class="place">{e.city}, {e.country}</div>
          {#if e.cadence}<span class="chip">{cadenceLabel(e.cadence)}</span>{/if}
        </div>
        <a class="btn" href={`/tournois/${e.id}`}>Voir la fiche<span class="sr"> de {e.name}</span></a>
      </li>
    {/each}
  </ol>
  {#if hasPrev || hasNext}
    <nav class="pager" aria-label="Pagination">
      {#if hasPrev}<a class="btn" href={pageHref(result.page - 1)}>Page précédente</a>{/if}
      {#if hasNext}<a class="btn" href={pageHref(result.page + 1)}>Page suivante</a>{/if}
    </nav>
  {/if}
{/if}

<style>
  ol { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
  li { display: grid; grid-template-columns: 88px minmax(0, 1fr) auto; gap: 20px; align-items: center; padding: 18px 22px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-big); }
  .date { text-align: center; border-right: 1px solid var(--border); padding-right: 20px; display: flex; flex-direction: column; }
  .day { font-family: var(--font-display); font-size: 26px; font-weight: var(--display-weight); color: var(--accent-text); line-height: 1.1; }
  .month { font-size: 13px; color: var(--muted); text-transform: uppercase; letter-spacing: .04em; }
  h3 { font-size: 20px; overflow-wrap: anywhere; }
  .place { color: var(--muted); margin: 2px 0 8px; }
  .empty, .box { padding: 32px 0; color: var(--muted); }
  .pager { display: flex; justify-content: space-between; gap: 12px; margin-top: 20px; }
  @media (max-width: 899px) {
    li { grid-template-columns: 64px minmax(0, 1fr); padding: 14px; gap: 14px; }
    li .btn { grid-column: 1 / -1; }
    .date { padding-right: 12px; }
  }
</style>
