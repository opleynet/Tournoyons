<script lang="ts">
  import '@fontsource-variable/fraunces';
  import '@fontsource-variable/inter';
  import '@fontsource-variable/bricolage-grotesque';
  import '@fontsource-variable/dm-sans';
  import '$lib/theme/tokens.css';
  import '$lib/theme/global.css';
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { invalidateAll } from '$app/navigation';
  import { app, initSession, chooseTheme, signOut } from '$lib/app.svelte';
  import ThemeSwitch from '$lib/components/ThemeSwitch.svelte';
  import SportSelect from '$lib/components/SportSelect.svelte';
  import { effectiveSport, sportCookie, type SiteSport } from '$lib/services/sport';

  let { children, data } = $props();
  onMount(() => { void initSession(); });

  // Sport affiché : le choix courant s'il est coché dans le profil, sinon le premier sport coché.
  const mySports = $derived(app.profile?.sports ?? []);
  const sport = $derived(app.signedIn && mySports.length ? effectiveSport(data.sport, mySports) : (data.sport as SiteSport));
  async function chooseSport(s: string) {
    document.cookie = sportCookie(s as SiteSport);
    await invalidateAll();
  }
  $effect(() => { if (sport !== data.sport) void chooseSport(sport); });

  const soon = ['Forum', 'Marché'];
  const here = (p: string) => page.url.pathname.startsWith(p);
</script>

<a class="skip sr" href="#contenu">Aller au contenu</a>
<header>
  <a class="logo" href="/">Tournoyons</a>
  <nav aria-label="Navigation principale" class="main">
    <a href="/" aria-current={page.url.pathname === '/' ? 'page' : undefined}>Accueil</a>
    <a href="/tournois" aria-current={here('/tournois') ? 'page' : undefined}>Tournois</a>
    <a href="/covoiturage" aria-current={here('/covoiturage') ? 'page' : undefined}>Covoiturage</a>
    <a href="/logement" aria-current={here('/logement') ? 'page' : undefined}>Logement</a>
    {#each soon as s (s)}<span class="soon" title="Bientôt disponible">{s}</span>{/each}
    {#if app.signedIn}<a href="/historique" aria-current={here('/historique') ? 'page' : undefined}>Historique</a>{/if}
    {#if app.profile?.role === 'admin'}<a href="/admin/utilisateurs" aria-current={here('/admin') ? 'page' : undefined}>Admin</a>{/if}
  </nav>
  <div class="who">
    {#if app.signedIn}
      {#if mySports.length}<SportSelect sports={mySports} current={sport} onchange={chooseSport} />{/if}
      <a class="btn" href="/profil">{app.profile?.first_name ?? app.profile?.username ?? 'Mon profil'}</a>
      <button class="btn" type="button" onclick={async () => { await signOut(); location.assign('/'); }}>Déconnexion</button>
    {:else}
      <a class="btn" href="/connexion">Se connecter</a>
    {/if}
  </div>
</header>

<div id="contenu" class="content">{@render children()}</div>

<footer>
  <span>© Tournoyons</span>
  <ThemeSwitch current={app.theme} onchoose={chooseTheme} />
</footer>

<nav aria-label="Navigation" class="bottom">
  <a href="/" aria-current={page.url.pathname === '/' ? 'page' : undefined}>Accueil</a>
  <a href="/tournois" aria-current={here('/tournois') ? 'page' : undefined}>Tournois</a>
  <a href="/covoiturage" aria-current={here('/covoiturage') || here('/logement') ? 'page' : undefined}>Annonces</a>
  {#if app.signedIn}
    <a href="/historique" aria-current={here('/historique') ? 'page' : undefined}>Historique</a>
  {:else}
    <span class="soon">Forum</span>
  {/if}
  <a href={app.signedIn ? '/profil' : '/connexion'} aria-current={here('/profil') ? 'page' : undefined}>Profil</a>
</nav>

<style>
  header { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 16px 32px; border-bottom: 1px solid var(--border); }
  .logo { display: inline-flex; align-items: center; min-height: 44px; font-family: var(--font-display); font-weight: var(--display-weight); font-size: 24px; color: var(--text); text-decoration: none; }
  .main { display: flex; gap: 20px; flex-wrap: wrap; }
  .main a, .main .soon { color: var(--muted); text-decoration: none; }
  .main a[aria-current='page'] { color: var(--accent-text); font-weight: 700; border-bottom: 2px solid var(--accent); padding-bottom: 4px; }
  .soon { cursor: default; }
  .who { display: flex; gap: 8px; align-items: center; }
  .content { min-height: 60vh; padding: 24px 48px 48px; }
  footer { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px; padding: 20px 48px; border-top: 1px solid var(--border); color: var(--muted); font-size: 14px; }
  .bottom { display: none; }
  .skip:focus { position: static; width: auto; height: auto; clip: auto; padding: 8px 16px; }
  @media (max-width: 899px) {
    header { padding: 12px 16px; }
    .main, .who .btn { display: none; }
    .content { padding: 16px 16px 88px; }
    footer { padding: 16px 16px 88px; }
    .bottom { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); position: fixed; inset: auto 0 0 0; background: var(--surface); border-top: 1px solid var(--border); }
    .bottom a, .bottom .soon { display: flex; align-items: center; justify-content: center; min-height: 56px; font-size: 13px; color: var(--muted); text-decoration: none; }
    .bottom a[aria-current='page'] { color: var(--accent-text); font-weight: 700; border-top: 3px solid var(--accent); margin-top: -1px; }
  }
</style>
