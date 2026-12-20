<script lang="ts">
  import { pageItems } from '../services/pagination';

  let { page, pageSize, total, href }: { page: number; pageSize: number; total: number; href: (page: number) => string } = $props();

  const pages = $derived(Math.max(1, Math.ceil(total / Math.max(1, pageSize))));
  const items = $derived(pageItems(page, pages));
</script>

{#if pages > 1}
  <nav class="pager" aria-label="Pagination">
    {#each items as it, i (i)}
      {#if it === '…'}
        <span class="dots" aria-hidden="true">…</span>
      {:else if it === page}
        <span class="num current" aria-current="page">{it}</span>
      {:else}
        <a class="num" href={href(it)} aria-label={`Page ${it}`}>{it}</a>
      {/if}
    {/each}
  </nav>
{/if}

<style>
  .pager { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin-top: 24px; }
  .num { display: inline-flex; align-items: center; justify-content: center; min-width: 44px; min-height: 44px; padding: 0 10px; border: 1px solid var(--border); border-radius: var(--radius-btn, 10px); background: var(--surface); color: inherit; text-decoration: none; font-weight: 600; }
  .num.current { background: var(--accent); color: var(--on-accent, #fff); border-color: var(--accent); }
  .dots { display: inline-flex; align-items: center; min-width: 24px; justify-content: center; color: var(--muted); }
</style>
