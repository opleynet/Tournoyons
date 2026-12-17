<script lang="ts">
  import { ApiError } from '../api/client';

  let { ondelete }: { ondelete: () => Promise<unknown> } = $props();

  const WORD = 'SUPPRIMER';
  let opened = $state(false);
  let typed = $state('');
  let busy = $state(false);
  let error = $state('');

  const close = () => { opened = false; typed = ''; error = ''; };

  async function confirmDelete(e: SubmitEvent) {
    e.preventDefault();
    if (typed !== WORD || busy) return;
    busy = true;
    error = '';
    try {
      await ondelete();
    } catch (err) {
      error = err instanceof ApiError && err.code === 'LAST_ADMIN'
        ? 'Vous êtes le dernier administrateur : désignez-en un autre avant de supprimer votre compte.'
        : 'Suppression impossible pour le moment. Réessayez dans un instant.';
      busy = false;
    }
  }
</script>

<section class="danger" aria-labelledby="supp-titre">
  <h2 id="supp-titre">Supprimer mon compte</h2>
  {#if !opened}
    <p>Supprime votre compte et votre connexion.</p>
    <button class="btn danger-btn" type="button" onclick={() => (opened = true)}>Supprimer mon compte</button>
  {:else}
    <form onsubmit={confirmDelete}>
      <p><strong>Cette action est définitive.</strong> Votre profil, votre connexion et les tournois que vous avez proposés seront supprimés. Vous pourrez créer un nouveau compte plus tard, mais rien ne sera récupérable.</p>
      <div class="field">
        <label for="mot">Tapez SUPPRIMER pour confirmer</label>
        <input id="mot" type="text" autocomplete="off" autocapitalize="characters" bind:value={typed} />
      </div>
      <div class="row">
        <button class="btn" type="button" onclick={close} disabled={busy}>Annuler</button>
        <button class="btn danger-btn primary-danger" type="submit" disabled={typed !== WORD || busy}>Supprimer définitivement</button>
      </div>
      {#if error}<p class="error" role="alert">{error}</p>{/if}
    </form>
  {/if}
</section>

<style>
  .danger { margin-top: 40px; padding: 20px; border: 1px solid var(--danger); border-radius: var(--radius-big); max-width: 480px; }
  h2 { font-size: 20px; margin-bottom: 8px; color: var(--danger); }
  p { margin: 0 0 12px; }
  form { display: flex; flex-direction: column; gap: 14px; }
  .row { display: flex; gap: 12px; flex-wrap: wrap; }
  .danger-btn { border-color: var(--danger); color: var(--danger); }
  .primary-danger:not(:disabled) { background: var(--danger); color: var(--bg); }
</style>
