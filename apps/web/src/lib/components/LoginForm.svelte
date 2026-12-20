<script lang="ts">
  let { mode = 'connexion', onGoogle, onEmail }: {
    mode?: 'connexion' | 'inscription';
    onGoogle: () => unknown;
    onEmail: (email: string) => Promise<unknown>;
  } = $props();
  const inscription = $derived(mode === 'inscription');
  const emailId = $derived(`email-${mode}`);
  let email = $state('');
  let error = $state('');
  let sent = $state(false);
  let busy = $state(false);

  async function google() {
    error = '';
    try {
      await onGoogle();
    } catch {
      error = 'Impossible de lancer la connexion Google. Réessayez ou utilisez votre e-mail.';
    }
  }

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
      error = 'Impossible d’envoyer le lien. Réessayez dans un instant.' + (inscription ? '' : ' Pas encore de compte ? Utilisez la partie Inscription.');
    } finally {
      busy = false;
    }
  }
</script>

<div class="login">
  <button class="btn primary" type="button" onclick={google}>{inscription ? 'S’inscrire avec Google' : 'Se connecter avec Google'}</button>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  <p class="or">ou</p>
  <form onsubmit={submit} novalidate>
    <div class="field">
      <label for={emailId}>Adresse e-mail</label>
      <input id={emailId} type="email" autocomplete="email" bind:value={email} />
    </div>
    <button class="btn" type="submit" disabled={busy}>{inscription ? 'Recevoir un lien d’inscription' : 'Recevoir un lien de connexion'}</button>
    {#if sent}<p class="status" role="status">Vérifiez votre boîte mail : un lien de connexion vous a été envoyé.</p>{/if}
  </form>
</div>

<style>
  .login { display: flex; flex-direction: column; gap: 16px; max-width: 420px; }
  form { display: flex; flex-direction: column; gap: 16px; }
  .or { text-align: center; color: var(--muted); margin: 0; }
</style>
