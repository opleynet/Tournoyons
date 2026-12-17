<script lang="ts">
  import { validateFilters } from '../services/filters';
  import type { SearchFilters } from '../types';

  let { filters, onsearch }: { filters: SearchFilters; onsearch: (f: SearchFilters) => void } = $props();

  // svelte-ignore state_referenced_locally
  let draft = $state<SearchFilters>({ ...filters });
  let errors = $state<{ from?: string; to?: string }>({});

  function submit(e: SubmitEvent) {
    e.preventDefault();
    errors = validateFilters(draft);
    if (Object.keys(errors).length) return;
    onsearch({ ...draft, q: draft.q.trim(), page: 1 });
  }
</script>

<form class="bar" aria-label="Recherche de tournois" onsubmit={submit} novalidate>
  <div class="cell wide"><label for="q">Quoi</label><input id="q" type="text" maxlength="100" placeholder="Nom du tournoi ou ville" bind:value={draft.q} /></div>
  <div class="cell"><label for="pays">Pays</label>
    <select id="pays" bind:value={draft.country}>
      <option value="">Tous</option><option value="FR">France</option><option value="BE">Belgique</option><option value="CH">Suisse</option>
      <option value="ES">Espagne</option><option value="IT">Italie</option><option value="DE">Allemagne</option><option value="GB">Royaume-Uni</option>
    </select></div>
  <div class="cell"><label for="du">Du</label><input id="du" type="date" bind:value={draft.from} aria-invalid={errors.from ? 'true' : undefined} /></div>
  <div class="cell"><label for="au">Au</label><input id="au" type="date" bind:value={draft.to} /></div>
  <div class="cell"><label for="cad">Cadence</label>
    <select id="cad" bind:value={draft.cadence}>
      <option value="">Toutes</option><option value="classic">Classique</option><option value="rapid">Rapide</option><option value="blitz">Blitz</option>
    </select></div>
  <button class="btn primary" type="submit">Rechercher</button>
  {#if errors.from}<p class="error full" role="alert">{errors.from}</p>{/if}
</form>

<style>
  .bar { display: grid; grid-template-columns: minmax(0, 1.6fr) repeat(4, minmax(0, 1fr)) auto; gap: 8px; align-items: end; padding: 12px; background: var(--field); border: 1px solid var(--field-border); border-radius: var(--radius-bar); }
  .cell { display: flex; flex-direction: column; gap: 2px; padding: 4px 12px; min-width: 0; }
  .cell label { font-size: 12px; font-weight: 700; color: var(--muted); }
  .cell input, .cell select { border: 0; background: transparent; padding: 0; min-height: 44px; width: 100%; }
  .full { grid-column: 1 / -1; padding: 0 12px; }
  .btn { min-height: 52px; }
  @media (max-width: 899px) {
    .bar { grid-template-columns: 1fr; border-radius: var(--radius-big); }
    .cell { border-bottom: 1px solid var(--border); padding: 8px 12px; }
  }
</style>
