<script lang="ts">
  import { ApiError } from '../api/client';
  import CityInput from './CityInput.svelte';
  import type { City, Profile, ProfilePatch, Theme } from '../types';

  let { profile, onsave, onpreview, searchCities }: {
    profile: Profile; onsave: (p: ProfilePatch) => Promise<unknown>; onpreview: (t: Theme | null) => void;
    searchCities?: (q: string) => Promise<City[]>;
  } = $props();

  /* svelte-ignore state_referenced_locally */
  let firstName = $state(profile.first_name ?? '');
  /* svelte-ignore state_referenced_locally */
  let lastName = $state(profile.last_name ?? '');
  /* svelte-ignore state_referenced_locally */
  let username = $state(profile.username);
  /* svelte-ignore state_referenced_locally */
  let city = $state(profile.city ?? '');
  /* svelte-ignore state_referenced_locally */
  let theme = $state<string>(profile.theme ?? '');
  let usernameError = $state('');
  let formError = $state('');
  let saved = $state(false);
  let busy = $state(false);

  const suspended = $derived(profile.status === 'suspended');
  const themes = [
    { id: 'club', title: 'Club', desc: 'Sombre, sobre et classique' },
    { id: 'chaleureux', title: 'Chaleureux', desc: 'Clair, coloré et convivial' },
    { id: '', title: 'Par défaut du site', desc: 'Suit le choix du site' },
  ];

  function choose(id: string) {
    theme = id;
    onpreview(id === '' ? null : (id as Theme));
  }

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    usernameError = formError = '';
    saved = false;
    if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) {
      usernameError = 'Le pseudo doit faire 3 à 30 caractères : lettres, chiffres ou _.';
      return;
    }
    const patch: ProfilePatch = {
      first_name: firstName.trim() || null,
      last_name: lastName.trim() || null,
      username,
      city: city.trim() || null,
      theme: theme === '' ? null : (theme as Theme),
    };
    busy = true;
    try {
      await onsave(patch);
      saved = true;
    } catch (err) {
      if (err instanceof ApiError && err.code === 'USERNAME_TAKEN') usernameError = 'Ce pseudo est déjà pris.';
      else formError = 'Enregistrement impossible. Réessayez.';
    } finally {
      busy = false;
    }
  }
</script>

{#if /^user_[0-9a-f]{12}$/.test(profile.username)}
  <p class="welcome" role="note">Bienvenue sur Tournoyons ! Votre compte est créé. Choisissez votre pseudo et l’apparence du site, puis enregistrez.</p>
{/if}

{#if suspended}<p class="error banner" role="alert">Votre compte est suspendu : vous ne pouvez plus modifier votre profil.</p>{/if}

<form onsubmit={submit} aria-label="Mon profil" novalidate>
  <div class="field"><label for="prenom">Prénom</label><input id="prenom" type="text" maxlength="60" autocomplete="given-name" bind:value={firstName} disabled={suspended} /></div>
  <div class="field"><label for="nom">Nom</label><input id="nom" type="text" maxlength="60" autocomplete="family-name" bind:value={lastName} disabled={suspended} /></div>
  <div class="field">
    <label for="pseudo">Pseudo</label>
    <input id="pseudo" type="text" maxlength="30" bind:value={username} disabled={suspended} aria-invalid={usernameError ? 'true' : undefined} aria-describedby={usernameError ? 'pseudo-err' : undefined} />
    {#if usernameError}<p id="pseudo-err" class="error">{usernameError}</p>{/if}
  </div>
  {#if searchCities}
    <CityInput id="ville" label="Ville" value={city} onchange={(v) => (city = v)} search={searchCities} disabled={suspended} />
  {:else}
    <div class="field"><label for="ville">Ville</label><input id="ville" type="text" maxlength="100" bind:value={city} disabled={suspended} /></div>
  {/if}

  <fieldset disabled={suspended}>
    <legend>Apparence du site</legend>
    {#each themes as t (t.id)}
      <label class="opt" class:on={theme === t.id}>
        <input type="radio" name="theme" value={t.id} checked={theme === t.id} onchange={() => choose(t.id)} />
        <span><strong>{t.title}</strong><small>{t.desc}</small></span>
      </label>
    {/each}
  </fieldset>

  <button class="btn primary" type="submit" disabled={suspended || busy}>Enregistrer</button>
  {#if formError}<p class="error" role="alert">{formError}</p>{/if}
  {#if saved}<p class="status" role="status">Profil enregistré.</p>{/if}
</form>

<style>
  form { display: flex; flex-direction: column; gap: 20px; }
  fieldset { border: 0; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
  legend { padding: 0; margin-bottom: 10px; }
  .opt { display: flex; align-items: center; gap: 12px; padding: 15px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-big); cursor: pointer; color: var(--text); font-weight: 400; font-size: 16px; }
  .opt.on { border: 2px solid var(--accent); padding: 14px; }
  .opt input { width: 20px; height: 20px; min-height: 0; margin: 0; padding: 0; }
  .opt span { display: flex; flex-direction: column; }
  small { color: var(--muted); font-size: 14px; }
  .welcome { padding: 12px 16px; background: var(--surface); border: 1px solid var(--accent); border-radius: var(--radius); margin: 0 0 16px; }
  .banner { padding: 12px 16px; border: 1px solid var(--danger); border-radius: var(--radius); margin-bottom: 16px; }
</style>
