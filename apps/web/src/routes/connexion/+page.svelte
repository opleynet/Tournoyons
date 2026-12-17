<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import LoginForm from '$lib/components/LoginForm.svelte';
  import { app, getAuth } from '$lib/app.svelte';
  import { safeReturnPath } from '$lib/services/safeReturn';

  // Après connexion, on arrive sur le profil, sauf demande explicite d'une autre page interne.
  const retour = $derived(safeReturnPath(page.url.searchParams.get('retour'), '/profil'));

  $effect(() => {
    if (app.ready && app.signedIn) void goto(retour, { replaceState: true });
  });
</script>
<svelte:head><title>Connexion ou création de compte · Tournoyons</title></svelte:head>
<h1>Connexion ou création de compte</h1>
<p class="intro">Première visite ? Choisissez Google ou votre e-mail : votre compte est créé automatiquement. Sinon, vous vous reconnectez.</p>
<LoginForm onGoogle={() => getAuth().signInWithGoogle(retour)} onEmail={(e) => getAuth().sendMagicLink(e, retour)} />
<p class="hint">Par e-mail, ouvrez le lien reçu dans <strong>ce même navigateur</strong>.</p>
<style>h1{margin-bottom:8px}.intro{color:var(--muted);margin:0 0 24px;max-width:520px}.hint{color:var(--muted);font-size:14px;margin-top:16px;max-width:420px}</style>
