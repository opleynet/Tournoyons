<script lang="ts">
  import { SPORT_OPTIONS } from '../services/sport';

  let { sports, current, onchange }: { sports: string[]; current: string; onchange: (s: string) => void } = $props();
  const options = $derived(SPORT_OPTIONS.filter((o) => sports.includes(o.id)));
</script>

<select aria-label="Sport" value={current} onchange={(e) => onchange(e.currentTarget.value)}>
  {#each options as o (o.id)}<option value={o.id}>{o.glyph} {o.label}</option>{/each}
</select>

<style>
  select { min-height: 44px; padding: 0 12px; border-radius: var(--radius); border: 1px solid var(--border); background: var(--surface); color: var(--text); font: inherit; font-weight: 600; }
</style>
