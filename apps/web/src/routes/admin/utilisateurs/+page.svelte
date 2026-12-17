<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import UserTable from '$lib/components/UserTable.svelte';
  import { app, getApi } from '$lib/app.svelte';
  import { isAdmin, loginRedirectTarget } from '$lib/services/guards';
  import type { AccountStatus, AdminFilters, AdminUser, Page, Role } from '$lib/types';

  let filters = $state<AdminFilters>({ q: '', role: '', status: '', page: 1 });
  let result = $state<Page<AdminUser> | null>(null);
  let error = $state('');

  const allowed = $derived(isAdmin(app.profile));

  async function load() {
    error = '';
    try { result = await getApi().adminListUsers(filters); } catch { error = 'Impossible de charger la liste.'; }
  }
  $effect(() => {
    if (!app.ready) return;
    if (!app.signedIn) void goto(loginRedirectTarget(page.url.pathname, page.url.search), { replaceState: true });
    else if (allowed) void load();
  });

  const patch = async (id: string, p: { role?: Role; status?: AccountStatus }) => {
    const updated = await getApi().adminPatchUser(id, p);
    if (result) result = { ...result, items: result.items.map((u) => (u.id === id ? { ...u, ...updated } : u)) };
  };
  const remove = async (id: string) => {
    await getApi().adminDeleteUser(id);
    if (result) result = { ...result, items: result.items.filter((u) => u.id !== id), total: result.total - 1 };
  };
  const search = (e: SubmitEvent) => { e.preventDefault(); filters.page = 1; void load(); };
</script>
<svelte:head><title>Utilisateurs · Tournoyons</title></svelte:head>
<h1>Utilisateurs</h1>
{#if !app.ready}
  <p role="status">Chargement…</p>
{:else if app.signedIn && !allowed}
  <h2>Accès refusé</h2><p>Cette page est réservée aux administrateurs.</p>
{:else if allowed}
  <form class="filters" onsubmit={search} aria-label="Filtrer les utilisateurs">
    <div class="field"><label for="uq">Recherche</label><input id="uq" type="search" bind:value={filters.q} /></div>
    <div class="field"><label for="ur">Rôle</label><select id="ur" bind:value={filters.role}><option value="">Tous</option><option value="user">Utilisateur</option><option value="moderator">Modérateur</option><option value="admin">Admin</option></select></div>
    <div class="field"><label for="us">Statut</label><select id="us" bind:value={filters.status}><option value="">Tous</option><option value="active">Actif</option><option value="suspended">Suspendu</option></select></div>
    <button class="btn primary" type="submit">Filtrer</button>
  </form>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  {#if result && app.profile}
    <p>{result.total} compte{result.total > 1 ? 's' : ''}</p>
    <UserTable users={result.items} currentUserId={app.profile.id} onpatch={patch} ondelete={remove} />
    <nav class="pager" aria-label="Pagination">
      <button class="btn" type="button" disabled={filters.page <= 1} onclick={() => { filters.page -= 1; void load(); }}>Page précédente</button>
      <button class="btn" type="button" disabled={filters.page * result.pageSize >= result.total} onclick={() => { filters.page += 1; void load(); }}>Page suivante</button>
    </nav>
  {/if}
{/if}
<style>h1{margin-bottom:20px}.filters{display:flex;gap:12px;flex-wrap:wrap;align-items:end;margin-bottom:20px}.pager{display:flex;gap:12px;margin-top:20px}</style>
