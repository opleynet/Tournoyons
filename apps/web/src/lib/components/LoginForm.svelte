<script lang="ts">
  let { onGoogle, onEmail }: { onGoogle: () => void; onEmail: (email: string) => Promise<unknown> } = $props();
  let email = $state('');
  let error = $state('');
  let sent = $state(false);
  let busy = $state(false);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    error = '';
    sent = false;
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      error = 'Adresse e-mail invalide.';
      return;
    }
    busy = true;
    try {
      await onEmail(value);
      sent = true;
    } catch {
      error = 'Impossible d’envoyer le lien. Réessayez dans un instant.';
    } finally {
      busy = false;
    }
  }
</script>

<div class="login">
  <button class="btn primary" type="button" onclick={onGoogle}>Continuer avec Google</button>
  <p class="or">ou</p>
  <form onsubmit={submit} novalidate>
    <div class="field">
      <label for="email">Adresse e-mail</label>
      <input id="email" type="email" autocomplete="email" bind:value={email} />
    </div>
    <button class="btn" type="submit" disabled={busy}>Recevoir un lien de connexion</button>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    {#if sent}<p class="status" role="status">Vérifiez votre boîte mail : un lien de connexion vous a été envoyé.</p>{/if}
  </form>
</div>

<style>
  .login { display: flex; flex-direction: column; gap: 16px; max-width: 420px; }
  form { display: flex; flex-direction: column; gap: 16px; }
  .or { text-align: center; color: var(--muted); margin: 0; }
</style>
