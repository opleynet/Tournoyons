<script lang="ts">
  import type { Profile, ProfilePatch } from '../types';

  let { profile, onsave }: { profile: Profile; onsave: (p: ProfilePatch) => Promise<unknown> } = $props();

  /* svelte-ignore state_referenced_locally */
  let pseudo = $state(profile.chessbar_username ?? '');
  let error = $state('');
  let saved = $state(false);
  let busy = $state(false);
  const suspended = $derived(profile.status === 'suspended');

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    error = '';
    saved = false;
    const value = pseudo.trim();
    if (value && !/^[A-Za-z0-9_.-]{2,40}$/.test(value)) {
      error = 'Le pseudo ChessBar fait 2 à 40 caractères : lettres, chiffres, _ . -';
      return;
    }
    busy = true;
    try {
      await onsave({ chessbar_username: value || null });
      saved = true;
    } catch {
      error = 'Enregistrement impossible. Réessayez.';
    } finally {
      busy = false;
    }
  }
</script>

<form onsubmit={submit} aria-label="Compte ChessBar" novalidate>
  <p class="help">
    ChessBar sert à trouver des parties d’échecs en vrai dans des bars et cafés. L’application n’offre pas d’accès aux
    comptes depuis d’autres sites : le pseudo est donc <strong>déclaré par vous</strong> et n’est pas vérifié.
    <a class="out" href="https://play.google.com/store/apps/details?id=com.chessbar" target="_blank" rel="noopener noreferrer">ChessBar sur Google Play</a>
  </p>
  <div class="field"><label for="chessbar">Pseudo ChessBar</label><input id="chessbar" type="text" maxlength="40" bind:value={pseudo} disabled={suspended} /></div>
  <button class="btn primary" type="submit" disabled={suspended || busy}>Enregistrer mon pseudo ChessBar</button>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  {#if saved}<p class="status" role="status">Pseudo ChessBar enregistré.</p>{/if}
</form>

<style>
  form { display: flex; flex-direction: column; gap: 20px; }
  .out { display: flex; align-items: center; min-height: 44px; }
  .help { color: var(--muted); font-size: 14px; margin: 0; }
</style>
