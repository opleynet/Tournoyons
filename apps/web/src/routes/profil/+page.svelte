<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import ProfileForm from '$lib/components/ProfileForm.svelte';
  import FederationCard from '$lib/components/FederationCard.svelte';
  import ChessBarCard from '$lib/components/ChessBarCard.svelte';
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

  async function refreshFederation() {
    const data = await getApi().refreshFederation();
    if (app.profile) app.profile = { ...app.profile, federation_data: data };
    return data;
  }
</script>
<svelte:head><title>Mon profil · Tournoyons</title></svelte:head>
<h1>Mon profil</h1>
{#if !app.ready}
  <p role="status">Chargement…</p>
{:else if app.profile}
  <div class="cols">
    <section aria-labelledby="h-site">
      <h2 id="h-site">Mon compte du site</h2>
      <ProfileForm profile={app.profile} onsave={save} onpreview={previewTheme} searchCities={(q) => getApi().searchCities(q)} />
      <DeleteAccount ondelete={deleteAccount} />
    </section>
    <section aria-labelledby="h-fed">
      <h2 id="h-fed">Mon compte officiel d’échecs</h2>
      <p class="sub">FIDE ou FFE</p>
      <FederationCard profile={app.profile} onsave={save} onrefresh={refreshFederation} />
    </section>
    <section aria-labelledby="h-cb">
      <h2 id="h-cb">Mon compte ChessBar</h2>
      <p class="sub">Parties en vrai, dans les bars</p>
      <ChessBarCard profile={app.profile} onsave={save} />
    </section>
  </div>
{:else if app.signedIn}
  <p class="error" role="alert">Profil introuvable. Déconnectez-vous puis reconnectez-vous.</p>
{/if}
<style>
  h1{margin-bottom:20px}
  .cols{display:grid;grid-template-columns:1fr;gap:40px}
  @media (min-width:1000px){.cols{grid-template-columns:repeat(3,minmax(0,1fr));gap:32px;align-items:start}}
  h2{margin:0 0 4px;font-size:1.25rem}
  .sub{color:var(--muted);margin:0 0 16px;font-size:14px}
  section > :global(form:first-of-type){margin-top:16px}
</style>
