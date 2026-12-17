<script lang="ts">
  import { formatCount, pluralTournaments, sportLabel } from '../services/sports';
  import type { Stats } from '../types';

  let { stats, error, onretry }: { stats: Stats | null; error: string | null; onretry: () => void } = $props();

  const rows = [
    { key: 'tournaments', label: 'Tournois' },
    { key: 'carpools', label: 'Covoiturage' },
    { key: 'housing', label: 'Logement' },
    { key: 'forum', label: 'Forum' },
    { key: 'market', label: 'Marché' },
  ] as const;
  // Le site ne filtre pas encore par sport : seul le compteur d'échecs mène à la liste.
  const linkFor = (sport: string) => (sport === 'chess' ? '/tournois' : null);
</script>

{#if error}
  <div class="box"><p class="error" role="alert">{error}</p><button class="btn" type="button" onclick={onretry}>Réessayer</button></div>
{:else if stats}
  <p class="total">{pluralTournaments(stats.totals.tournaments)}</p>
  <div class="grid">
    {#each stats.sports as s (s.sport)}
      <article>
        <h3>{sportLabel(s.sport)}</h3>
        <dl>
          {#each rows as r (r.key)}
            {@const value = s[r.key]}
            <div class:main={r.key === 'tournaments'}>
              <dt>{r.label}</dt>
              <dd class:soon={value === null}>
                {#if r.key === 'tournaments' && linkFor(s.sport)}
                  <a href={linkFor(s.sport)} aria-label={s.tournaments === 1 ? 'Voir le tournoi' : `Voir les ${formatCount(s.tournaments)} tournois`}>{formatCount(value)}</a>
                {:else}
                  {formatCount(value)}
                {/if}
              </dd>
            </div>
          {/each}
        </dl>
      </article>
    {/each}
  </div>
{/if}

<style>
  .total { font-family: var(--font-display); font-weight: var(--display-weight); font-size: 22px; color: var(--accent-text); margin: 0 0 16px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
  article { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-big); padding: 20px 22px; }
  h3 { font-size: 22px; margin-bottom: 12px; overflow-wrap: anywhere; }
  dl { margin: 0; }
  dl div { display: flex; justify-content: space-between; align-items: center; min-height: 44px; border-bottom: 1px solid var(--border); }
  dl div:last-child { border-bottom: 0; }
  dt { color: var(--muted); }
  dd { margin: 0; font-weight: 700; }
  .main dd { font-family: var(--font-display); font-size: 24px; color: var(--accent-text); }
  .soon { font-weight: 400; font-size: 14px; color: var(--muted); }
  dd a { color: inherit; display: inline-flex; align-items: center; min-height: 44px; }
  .box { padding: 24px 0; display: flex; flex-direction: column; gap: 12px; align-items: flex-start; }
</style>
