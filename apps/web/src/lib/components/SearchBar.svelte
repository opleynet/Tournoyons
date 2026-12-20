<script lang="ts">
  import { validateFilters } from '../services/filters';
  import type { FranceGeo, SearchFilters } from '../types';

  let { filters, geo = null, onsearch }: { filters: SearchFilters; geo?: FranceGeo | null; onsearch: (f: SearchFilters) => void } = $props();

  // svelte-ignore state_referenced_locally
  let draft = $state<SearchFilters>({ ...filters });
  let errors = $state<{ from?: string; to?: string }>({});

  const france = $derived(draft.country === 'FR' && !!geo);
  const departments = $derived(
    (draft.region ? geo?.regions.filter((r) => r.code === draft.region) : geo?.regions)?.flatMap((r) => r.departments) ?? [],
  );

  function onCountry() {
    if (draft.country !== 'FR') { draft.region = ''; draft.department = ''; }
  }
  function onRegion() {
    if (draft.department && !departments.some((d) => d.code === draft.department)) draft.department = '';
  }
  function onDepartment() {
    const r = geo?.regions.find((x) => x.departments.some((d) => d.code === draft.department));
    if (r) draft.region = r.code;
  }

  function submit(e: SubmitEvent) {
    e.preventDefault();
    errors = validateFilters(draft);
    if (Object.keys(errors).length) return;
    const fr = draft.country === 'FR';
    onsearch({ ...draft, region: fr ? draft.region : '', department: fr ? draft.department : '', q: draft.q.trim(), page: 1 });
  }
</script>

<form class="bar" aria-label="Recherche de tournois" onsubmit={submit} novalidate>
  <div class="cell wide"><label for="q">Quoi</label><input id="q" type="text" maxlength="100" placeholder="Nom du tournoi ou ville" bind:value={draft.q} /></div>
  <div class="cell"><label for="pays">Pays</label>
    <select id="pays" bind:value={draft.country} onchange={onCountry}>
      <option value="">Tous</option><option value="FR">France</option><option value="BE">Belgique</option><option value="CH">Suisse</option>
      <option value="ES">Espagne</option><option value="IT">Italie</option><option value="DE">Allemagne</option><option value="GB">Royaume-Uni</option>
    </select></div>
  {#if france && geo}
    <div class="cell"><label for="region">Région</label>
      <select id="region" bind:value={draft.region} onchange={onRegion}>
        <option value="">Toutes</option>
        {#each geo.regions as r (r.code)}<option value={r.code}>{r.name}</option>{/each}
      </select></div>
    <div class="cell"><label for="dep">Département</label>
      <select id="dep" bind:value={draft.department} onchange={onDepartment}>
        <option value="">Tous</option>
        {#each departments as d (d.code)}<option value={d.code}>{d.code} – {d.name}</option>{/each}
      </select></div>
  {/if}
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
  .bar { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); grid-auto-flow: row; gap: 8px; align-items: end; padding: 12px; background: var(--field); border: 1px solid var(--field-border); border-radius: var(--radius-bar); }
  .cell.wide { grid-column: span 2; }
  .btn { justify-self: start; }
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
