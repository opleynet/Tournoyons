<script lang="ts">
  import { formatCount } from '../services/sports';
  import type { Stats } from '../types';

  let { stats, error, onretry }: { stats: Stats | null; error: string | null; onretry: () => void } = $props();

  // Les modules pas encore livrés valent null : « Bientôt ».
  const modules = $derived(
    stats
      ? ([
          { title: 'Forum', label: 'Discussions', value: stats.forum },
          { title: 'Marché', label: 'Annonces', value: stats.market },
        ] as const)
      : [],
  );
</script>

{#if error}
  <div class="box"><p class="error" role="alert">{error}</p><button class="btn" type="button" onclick={onretry}>Réessayer</button></div>
{:else if stats}
  <div class="grid">
    <article aria-labelledby="st-membres">
      <h3 id="st-membres">Membres</h3>
      <dl>
        <div class="main"><dt>Inscrits</dt><dd>{formatCount(stats.users.total)}</dd></div>
        <div><dt>Nouveaux (30 jours)</dt><dd>{formatCount(stats.users.recent)}</dd></div>
      </dl>
    </article>

    <article aria-labelledby="st-tournois">
      <h3 id="st-tournois">Tournois</h3>
      <dl>
        <div class="main"><dt>Total</dt><dd>{formatCount(stats.tournaments.total)}</dd></div>
        <div>
          <dt>À venir</dt>
          <dd>
            {#if stats.tournaments.upcoming > 0}
              <a href="/tournois" aria-label={stats.tournaments.upcoming === 1 ? 'Voir le tournoi à venir' : `Voir les ${formatCount(stats.tournaments.upcoming)} tournois à venir`}>{formatCount(stats.tournaments.upcoming)}</a>
            {:else}
              {formatCount(stats.tournaments.upcoming)}
            {/if}
          </dd>
        </div>
        <div><dt>Passés</dt><dd>{formatCount(stats.tournaments.past)}</dd></div>
      </dl>
    </article>

    <article aria-labelledby="st-covoiturage">
      <h3 id="st-covoiturage">Covoiturage</h3>
      {#if stats.carpools}
        <dl>
          <div class="main"><dt>Total</dt><dd>{formatCount(stats.carpools.total)}</dd></div>
          <div>
            <dt>En cours</dt>
            <dd>
              {#if stats.carpools.ongoing > 0}
                <a href="/covoiturage" aria-label={stats.carpools.ongoing === 1 ? 'Voir le covoiturage en cours' : `Voir les ${formatCount(stats.carpools.ongoing)} covoiturages en cours`}>{formatCount(stats.carpools.ongoing)}</a>
              {:else}
                {formatCount(stats.carpools.ongoing)}
              {/if}
            </dd>
          </div>
          <div><dt>Passés</dt><dd>{formatCount(stats.carpools.past)}</dd></div>
        </dl>
      {:else}
        <dl><div class="main"><dt>Annonces</dt><dd class="soon">{formatCount(null)}</dd></div></dl>
      {/if}
    </article>

    <article aria-labelledby="st-logement">
      <h3 id="st-logement">Logement</h3>
      {#if stats.housing}
        <dl>
          <div class="main"><dt>Total</dt><dd>{formatCount(stats.housing.total)}</dd></div>
          <div>
            <dt>En cours</dt>
            <dd>
              {#if stats.housing.ongoing > 0}
                <a href="/logement" aria-label={stats.housing.ongoing === 1 ? 'Voir le logement en cours' : `Voir les ${formatCount(stats.housing.ongoing)} logements en cours`}>{formatCount(stats.housing.ongoing)}</a>
              {:else}
                {formatCount(stats.housing.ongoing)}
              {/if}
            </dd>
          </div>
          <div><dt>Passés</dt><dd>{formatCount(stats.housing.past)}</dd></div>
        </dl>
      {:else}
        <dl><div class="main"><dt>Annonces</dt><dd class="soon">{formatCount(null)}</dd></div></dl>
      {/if}
    </article>

    {#each modules as m (m.title)}
      <article aria-labelledby={`st-${m.title}`}>
        <h3 id={`st-${m.title}`}>{m.title}</h3>
        <dl>
          <div class="main"><dt>{m.label}</dt><dd class:soon={m.value === null}>{formatCount(m.value)}</dd></div>
        </dl>
      </article>
    {/each}
  </div>
{/if}

<style>
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 16px; }
  article { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-big); padding: 18px 18px 8px; }
  h3 { font-size: 20px; margin-bottom: 8px; overflow-wrap: anywhere; }
  dl { margin: 0; }
  dl div { display: flex; justify-content: space-between; align-items: center; gap: 8px; min-height: 44px; border-bottom: 1px solid var(--border); }
  dl div:last-child { border-bottom: 0; }
  dt { color: var(--muted); font-size: 14px; }
  dd { margin: 0; font-weight: 700; text-align: right; }
  .main dd { font-family: var(--font-display); font-size: 24px; color: var(--accent-text); }
  .soon { font-weight: 400; font-size: 14px; color: var(--muted); font-family: inherit; }
  .main .soon { font-size: 14px; color: var(--muted); font-family: inherit; }
  dd a { color: inherit; display: inline-flex; align-items: center; min-height: 44px; }
  .box { padding: 24px 0; display: flex; flex-direction: column; gap: 12px; align-items: flex-start; }
</style>
