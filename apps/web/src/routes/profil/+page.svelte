<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import ProfileForm from '$lib/components/ProfileForm.svelte';
  import DeleteAccount from '$lib/components/DeleteAccount.svelte';
  import { afterAccountDeleted, app, getApi, previewTheme, refreshProfile } from '$lib/app.svelte';
  import { loginRedirectTarget } from '$lib/services/guards';
  import type { ProfilePatch } from '$lib/types';

  $effect(() => {
    if (app.ready && !app.signedIn) void goto(loginRedirectTarget(page.url.pathname, page.url.search), { replaceState: true });
  });

  async function deleteAccount() {
    await getApi().deleteMe();
    await afterAccountDeleted();
    await goto('/?compte=supprime', { replaceState: true });
  }

  async function save(p: ProfilePatch) {
    app.profile = await getApi().patchMe(p);
    await refreshProfile();
  }
</script>
<svelte:head><title>Mon profil · Tournoyons</title></svelte:head>
<h1>Mon profil</h1>
{#if !app.ready}
  <p role="status">Chargement…</p>
{:else if app.profile}
  <ProfileForm profile={app.profile} onsave={save} onpreview={previewTheme} />
  <DeleteAccount ondelete={deleteAccount} />
{:else if app.signedIn}
  <p class="error" role="alert">Profil introuvable. Déconnectez-vous puis reconnectez-vous.</p>
{/if}
<style>h1{margin-bottom:20px}</style>
