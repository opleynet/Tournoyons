<script lang="ts">
  let { path }: { path: string } = $props();
  const TABS = [
    { href: '/admin/utilisateurs', label: 'Utilisateurs' },
    { href: '/admin/imports-tournois', label: 'Imports tournois' },
  ];
</script>

<nav aria-label="Administration" class="tabs">
  {#each TABS as t (t.href)}
    <a href={t.href} aria-current={path.startsWith(t.href) ? 'page' : undefined}>{t.label}</a>
  {/each}
</nav>

<style>
  .tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 24px; border-bottom: 1px solid var(--border); }
  a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; color: var(--muted); text-decoration: none; border-bottom: 3px solid transparent; margin-bottom: -1px; }
  a[aria-current='page'] { color: var(--accent-text); font-weight: 700; border-bottom-color: var(--accent); }
</style>
