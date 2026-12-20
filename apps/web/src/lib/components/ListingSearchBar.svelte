<script lang="ts">
  import type { FranceGeo, ListingFilters } from '../types';

  let { filters, geo = null, onsearch }: { filters: ListingFilters; geo?: FranceGeo | null; onsearch: (f: ListingFilters) => void } = $props();

  // svelte-ignore state_referenced_locally
  let draft = $state<ListingFilters>({ ...filters });
  const departments = $derived((draft.region ? geo?.regions.filter((r) => r.code === draft.region) : geo?.regions)?.flatMap((r) => r.departments) ?? []);

  function onRegion() {
    if (draft.department && !departments.some((d) => d.code === draft.department)) draft.department = '';
  }
  function onDepartment() {
    const r = geo?.regions.find((x) => x.departments.some((d) => d.code === draft.department));
    if (r) draft.region = r.code;
  }
  function submit(e: SubmitEvent) {
    e.preventDefault();
    onsearch({ ...draft, q: draft.q.trim(), event: '', page: 1 });
  }
</script>

<form class="bar" aria-label="Recherche d’annonces" onsubmit={submit}>
  {#if geo}
    <div class="cell"><label for="a-region">Région</label>
      <select id="a-region" bind:value={draft.region} onchange={onRegion}>
        <option value="">Toutes</option>
        {#each geo.regions as r (r.code)}<option value={r.code}>{r.name}</option>{/each}
      </select></div>
    <div class="cell"><label for="a-dep">Département</label>
      <select id="a-dep" bind:value={draft.department} onchange={onDepartment}>
        <option value="">Tous</option>
        {#each departments as d (d.code)}<option value={d.code}>{d.code} – {d.name}</option>{/each}
      </select></div>
  {/if}
  <div class="cell wide"><label for="a-q">Tournoi</label><input id="a-q" type="text" maxlength="100" placeholder="Nom du tournoi ou ville" bind:value={draft.q} /></div>
  <div class="cell"><label for="a-from">À partir du</label><input id="a-from" type="date" bind:value={draft.from} /></div>
  <button class="btn primary" type="submit">Rechercher</button>
</form>

<style>
  .bar { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; align-items: end; padding: 12px; background: var(--field); border: 1px solid var(--field-border); border-radius: var(--radius-bar); }
  .cell { display: flex; flex-direction: column; gap: 2px; padding: 4px 12px; min-width: 0; }
  .cell.wide { grid-column: span 2; }
  .cell label { font-size: 12px; font-weight: 700; color: var(--muted); }
  .cell input, .cell select { border: 0; background: transparent; padding: 0; min-height: 44px; width: 100%; }
  .btn { min-height: 52px; }
  @media (max-width: 899px) {
    .bar { grid-template-columns: 1fr; border-radius: var(--radius-big); }
    .cell.wide { grid-column: auto; }
    .cell { border-bottom: 1px solid var(--border); padding: 8px 12px; }
  }
</style>
