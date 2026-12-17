<script lang="ts">
  import type { Theme } from '../types';

  let { current, onchoose }: { current: Theme; onchoose: (t: Theme) => Promise<unknown> | unknown } = $props();
  let error = $state('');
  const options: { id: Theme; label: string }[] = [{ id: 'club', label: 'Club' }, { id: 'chaleureux', label: 'Chaleureux' }];

  async function pick(t: Theme) {
    error = '';
    try {
      await onchoose(t);
    } catch {
      error = 'Impossible d’enregistrer votre choix d’apparence.';
    }
  }
</script>

<div role="group" aria-label="Apparence" class="sw">
  <span>Apparence</span>
  {#each options as o (o.id)}
    <button type="button" class="btn" class:primary={current === o.id} aria-pressed={current === o.id} onclick={() => pick(o.id)}>{o.label}</button>
  {/each}
  {#if error}<span class="error" role="alert">{error}</span>{/if}
</div>

<style>
  .sw { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; color: var(--muted); font-size: 14px; }
</style>
