<script lang="ts">
  import type { AccountStatus, AdminUser, Role } from '../types';

  let { users, currentUserId, onpatch, ondelete, confirm = (m: string) => globalThis.confirm(m) }: {
    users: AdminUser[]; currentUserId: string;
    onpatch: (id: string, p: { role?: Role; status?: AccountStatus }) => Promise<unknown>;
    ondelete: (id: string) => Promise<unknown>;
    confirm?: (message: string) => boolean;
  } = $props();

  let error = $state('');
  const ROLE_LABEL: Record<Role, string> = { user: 'Utilisateur', moderator: 'Modérateur', admin: 'Admin' };

  async function run(fn: () => Promise<unknown>) {
    error = '';
    try {
      await fn();
    } catch {
      error = 'Action impossible : vérifiez vos droits puis réessayez.';
    }
  }
  const remove = (u: AdminUser) => {
    if (confirm(`Supprimer définitivement le compte « ${u.username} » et ses données ?`)) return run(() => ondelete(u.id));
  };
</script>

{#if error}<p class="error" role="alert">{error}</p>{/if}
<div class="scroll">
  <table>
    <thead><tr><th>Pseudo</th><th>E-mail</th><th>Rôle</th><th>Statut</th><th>Actions</th></tr></thead>
    <tbody>
      {#each users as u (u.id)}
        <tr>
          <td>{u.username}</td>
          <td>{u.email ?? ''}</td>
          {#if u.id === currentUserId}
            <td>{ROLE_LABEL[u.role]} (vous)</td><td>{u.status === 'active' ? 'Actif' : 'Suspendu'}</td><td></td>
          {:else}
            <td>
              <select aria-label={`Rôle de ${u.username}`} value={u.role} onchange={(e) => run(() => onpatch(u.id, { role: e.currentTarget.value as Role }))}>
                <option value="user">Utilisateur</option><option value="moderator">Modérateur</option><option value="admin">Admin</option>
              </select>
            </td>
            <td>{u.status === 'active' ? 'Actif' : 'Suspendu'}</td>
            <td class="actions">
              {#if u.status === 'active'}
                <button class="btn" type="button" onclick={() => run(() => onpatch(u.id, { status: 'suspended' }))}>Suspendre</button>
              {:else}
                <button class="btn" type="button" onclick={() => run(() => onpatch(u.id, { status: 'active' }))}>Réactiver</button>
              {/if}
              <button class="btn" type="button" onclick={() => remove(u)}>Supprimer</button>
            </td>
          {/if}
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .scroll { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--border); vertical-align: middle; }
  th { font-size: 13px; color: var(--muted); }
  .actions { display: flex; gap: 8px; flex-wrap: wrap; }
  select { min-height: 44px; }
</style>
