<script lang="ts">
  import { SPORT_OPTIONS } from '../services/sport';
  import SportIcon from './SportIcon.svelte';

  let { sports, current, onchange }: { sports: string[]; current: string; onchange: (s: string) => void } = $props();
  const options = $derived(SPORT_OPTIONS.filter((o) => sports.includes(o.id)));
  const shown = $derived(SPORT_OPTIONS.find((o) => o.id === current) ?? options[0]);

  let open = $state(false);
  let active = $state(0);
  let root: HTMLDivElement | undefined = $state();

  function show() {
    active = Math.max(0, options.findIndex((o) => o.id === current));
    open = true;
  }
  function pick(id: string) {
    open = false;
    if (id !== current) onchange(id);
  }
  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') { open = false; return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) { show(); return; }
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
    } else if ((e.key === 'Enter' || e.key === ' ') && open) {
      e.preventDefault();
      const o = options[active];
      if (o) pick(o.id);
    }
  }
  function outside(e: Event) {
    if (open && root && !root.contains(e.target as Node)) open = false;
  }
</script>

<svelte:document onpointerdown={outside} />

<div class="sport" bind:this={root}>
  <button
    type="button"
    class="trigger"
    role="combobox"
    aria-label="Sport"
    aria-haspopup="listbox"
    aria-expanded={open}
    aria-controls="sport-list"
    aria-activedescendant={open ? `sport-opt-${options[active]?.id}` : undefined}
    onclick={() => (open ? (open = false) : show())}
    {onkeydown}
  >
    {#if shown}<SportIcon sport={shown.id} size={18} /><span>{shown.label}</span>{/if}
    <svg class="chev" aria-hidden="true" width="12" height="12" viewBox="0 0 12 12"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
  </button>
  {#if open}
    <ul id="sport-list" role="listbox" aria-label="Sport">
      {#each options as o, i (o.id)}
        <li
          id="sport-opt-{o.id}"
          role="option"
          aria-selected={o.id === current}
          class:active={i === active}
          onclick={() => pick(o.id)}
          onkeydown={() => {}}
          onpointerenter={() => (active = i)}
        >
          <SportIcon sport={o.id} size={18} /><span>{o.label}</span>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .sport { position: relative; }
  .trigger { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 12px; border-radius: var(--radius); border: 1px solid var(--border); background: var(--surface); color: var(--text); font: inherit; font-weight: 600; cursor: pointer; }
  .trigger:focus-visible, li:focus-visible { outline: 2px solid var(--accent, currentColor); outline-offset: 2px; }
  .chev { opacity: 0.7; }
  ul { position: absolute; right: 0; top: calc(100% + 6px); z-index: 20; min-width: 100%; margin: 0; padding: 4px; list-style: none; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); box-shadow: 0 8px 24px rgb(0 0 0 / 0.35); }
  li { display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 0 12px; border-radius: calc(var(--radius) - 2px); cursor: pointer; font-weight: 600; white-space: nowrap; }
  li.active { background: color-mix(in srgb, var(--text) 10%, transparent); }
  li[aria-selected='true'] { color: var(--accent, inherit); }
</style>
