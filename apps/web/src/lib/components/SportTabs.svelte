<script lang="ts">
  import type { Snippet } from 'svelte';
  import { nextSports, SPORT_OPTIONS } from '../services/sport';
  import SportIcon from './SportIcon.svelte';

  let { sports, disabled = false, onchange, children }: {
    sports: string[]; disabled?: boolean; onchange: (next: string[]) => void; children: Snippet<[string]>;
  } = $props();
  let active = $state<string>('chess');
  const label = (id: string) => SPORT_OPTIONS.find((o) => o.id === id)?.label ?? id;
</script>

<div class="tabs" role="tablist" aria-label="Sports">
  {#each SPORT_OPTIONS as o (o.id)}
    {@const on = sports.includes(o.id)}
    <div class="tab" class:active={active === o.id}>
      <label class="show">
        <input type="checkbox" checked={on} disabled={disabled || (on && sports.length === 1)} aria-label={`Afficher ${o.label} sur le site`}
          onchange={(e) => { const n = nextSports(sports, o.id, e.currentTarget.checked); if (n) onchange(n); else e.currentTarget.checked = true; }} />
      </label>
      <button type="button" role="tab" id={`tab-${o.id}`} aria-selected={active === o.id} aria-controls="panel-sport" onclick={() => (active = o.id)}><SportIcon sport={o.id} />{o.label}</button>
    </div>
  {/each}
</div>
<div id="panel-sport" role="tabpanel" aria-labelledby={`tab-${active}`}>
  {#if !sports.includes(active)}<p class="off">{label(active)} n’est pas affiché sur le site : cochez la case de l’onglet pour l’utiliser.</p>{/if}
  {@render children(active)}
</div>

<style>
  .tabs { display: flex; gap: 8px; margin-bottom: 24px; border-bottom: 1px solid var(--border); }
  .tab { display: flex; align-items: center; border-bottom: 3px solid transparent; margin-bottom: -1px; }
  .tab.active { border-bottom-color: var(--accent); }
  .show { display: inline-flex; align-items: center; justify-content: center; min-width: 44px; min-height: 44px; cursor: pointer; }
  .show input { width: 22px; height: 22px; min-height: 0; margin: 0; padding: 0; accent-color: var(--accent); }
  [role='tab'] { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 16px 0 0; background: none; border: 0; color: var(--muted); font: inherit; font-weight: 600; font-size: 1.125rem; cursor: pointer; }
  [aria-selected='true'] { color: var(--text); }
  .off { padding: 12px 16px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); color: var(--muted); margin: 0 0 20px; }
</style>
