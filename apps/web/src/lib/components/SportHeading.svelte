<script lang="ts">
  let { id, title, subtitle = '', checked, disabled = false, onchange }: {
    id: string; title: string; subtitle?: string; checked: boolean; disabled?: boolean; onchange: (v: boolean) => void;
  } = $props();
</script>

<div class="head">
  <label class="show">
    <input type="checkbox" {checked} {disabled} aria-label={`Afficher : ${title}`} onchange={(e) => onchange(e.currentTarget.checked)} />
  </label>
  <div>
    <h2 {id}>{title}</h2>
    {#if subtitle}<p class="sub">{subtitle}</p>{/if}
  </div>
</div>

<style>
  .head { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 16px; }
  .show { display: inline-flex; align-items: center; justify-content: center; min-width: 44px; min-height: 44px; cursor: pointer; }
  .show input { width: 22px; height: 22px; min-height: 0; margin: 0; padding: 0; accent-color: var(--accent); }
  h2 { margin: 0 0 4px; font-size: 1.25rem; padding-top: 8px; }
  .sub { color: var(--muted); margin: 0; font-size: 14px; }
</style>
