<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import AvatarEditor from '$lib/components/AvatarEditor.svelte';
  import ProfileForm from '$lib/components/ProfileForm.svelte';
  import FederationCard from '$lib/components/FederationCard.svelte';
  import SportTabs from '$lib/components/SportTabs.svelte';
  import ChessBarCard from '$lib/components/ChessBarCard.svelte';
  import DeleteAccount from '$lib/components/DeleteAccount.svelte';
  import { afterAccountDeleted, app, getApi, getSupabase, previewTheme, refreshProfile } from '$lib/app.svelte';
  import { avatarPath } from '$lib/services/avatar';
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

  const saveSports = (sports: string[]) => save({ sports });

  async function save(p: ProfilePatch) {
    app.profile = await getApi().patchMe(p);
    await refreshProfile();
  }

  // La photo va dans le dossier du membre (règles du stockage), puis son adresse est enregistrée par l'API.
  const storedPath = (url: string | null) => url?.split('/object/public/avatars/')[1] ?? null;
  async function uploadAvatar(photo: Blob) {
    const me = app.profile!;
    const path = avatarPath(me.id, photo.type || 'image/jpeg');
    const bucket = getSupabase().storage.from('avatars');
    const up = await bucket.upload(path, photo, { contentType: photo.type || 'image/jpeg', upsert: false });
    if (up.error) throw up.error;
    const old = storedPath(me.avatar_url);
    await save({ avatar_url: bucket.getPublicUrl(path).data.publicUrl });
    if (old) await bucket.remove([old]).catch(() => undefined);
  }
  async function removeAvatar() {
    const old = storedPath(app.profile!.avatar_url);
    await save({ avatar_url: null });
    if (old) await getSupabase().storage.from('avatars').remove([old]).catch(() => undefined);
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
      <AvatarEditor name={app.profile.display_name || app.profile.username} url={app.profile.avatar_url} onupload={uploadAvatar} onremove={removeAvatar} />
      <ProfileForm profile={app.profile} onsave={save} onpreview={previewTheme} searchCities={(q) => getApi().searchCities(q)} />
      <DeleteAccount ondelete={deleteAccount} />
    </section>
    <div class="sports">
      <SportTabs sports={app.profile.sports} disabled={app.profile.status === 'suspended'} onchange={saveSports}>
        {#snippet children(active)}
          {#if active === 'chess'}
            <div class="two">
              <section aria-labelledby="h-fed">
                <h2 id="h-fed">Mon compte officiel d’échecs</h2>
                <p class="sub">FIDE ou FFE</p>
                <FederationCard profile={app.profile!} onsave={save} onrefresh={refreshFederation} />
              </section>
              <section aria-labelledby="h-cb">
                <h2 id="h-cb">Mon compte ChessBar</h2>
                <p class="sub">Parties en vrai, dans les bars</p>
                <ChessBarCard profile={app.profile!} onsave={save} />
              </section>
            </div>
          {:else}
            <div class="two">
              <section aria-labelledby="h-pk1"><h2 id="h-pk1">Mon compte poker</h2><p class="sub">Bientôt disponible : les informations poker arriveront ici.</p></section>
              <section aria-labelledby="h-pk2"><h2 id="h-pk2">Mes classements poker</h2><p class="sub">Bientôt disponible.</p></section>
            </div>
          {/if}
        {/snippet}
      </SportTabs>
    </div>
  </div>
{:else if app.signedIn}
  <p class="error" role="alert">Profil introuvable. Déconnectez-vous puis reconnectez-vous.</p>
{/if}
<style>
  h1{margin-bottom:20px}
  .cols{display:grid;grid-template-columns:1fr;gap:40px}
  @media (min-width:1000px){.cols{grid-template-columns:repeat(3,minmax(0,1fr));gap:32px;align-items:start}}
  .two{display:flex;flex-direction:column;gap:40px}
  @media (min-width:1000px){.sports{grid-column:span 2}.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:32px;align-items:start}}
  .sub{color:var(--muted);margin:0 0 16px;font-size:14px}
  h2{margin:0 0 4px;font-size:1.25rem}
  section > :global(form:first-of-type){margin-top:16px}
</style>
