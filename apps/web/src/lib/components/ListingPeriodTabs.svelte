<script lang="ts">
  import type { ListingPeriod } from '../types';

  let { period, href }: { period: ListingPeriod; href: (p: ListingPeriod) => string } = $props();
  const tabs: { id: ListingPeriod; label: string }[] = [{ id: 'active', label: 'Actifs' }, { id: 'past', label: 'Passés' }];
</script>

<nav class="tabs" aria-label="Période">
  {#each tabs as t (t.id)}
    <a href={href(t.id)} aria-current={t.id === period ? 'page' : undefined}>{t.label}</a>
  {/each}
</nav>

<style>
  .tabs { display: flex; gap: 8px; margin: 0 0 16px; }
  a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 20px; border-radius: 999px; border: 1px solid var(--border); color: var(--muted); font-weight: 600; text-decoration: none; }
  a[aria-current='page'] { background: var(--surface); color: var(--accent, var(--text)); border-color: var(--accent, var(--border)); }
  a:focus-visible { outline: 2px solid var(--accent, currentColor); outline-offset: 2px; }
</style>
