<script lang="ts">
  /** Vignette d'un hébergement : sa photo principale, ou un cadre vide. */
  let { src, alt, wide = false }: { src: string | null; alt: string; wide?: boolean } = $props();
  const ok = $derived(src && src.startsWith('https://') ? src : null);
</script>

{#if ok}
  <img class:wide src={ok} {alt} loading="lazy" referrerpolicy="no-referrer" />
{:else}
  <span class="ph" class:wide aria-hidden="true"></span>
{/if}

<style>
  img, .ph { width: 104px; height: 78px; object-fit: cover; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); flex: none; display: block; }
  .wide { width: 100%; height: auto; aspect-ratio: 4 / 3; max-height: 160px; }
</style>
