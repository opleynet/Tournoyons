<script lang="ts">
  import { ApiError } from '../api/client';
  import { formatDate } from '../services/format';
  import type { FederationData, Profile, ProfilePatch } from '../types';

  let { profile, onsave, onrefresh }: {
    profile: Profile;
    onsave: (p: ProfilePatch) => Promise<unknown>;
    onrefresh: () => Promise<FederationData>;
  } = $props();

  /* svelte-ignore state_referenced_locally */
  let fide = $state(profile.fide_id ?? '');
  /* svelte-ignore state_referenced_locally */
  let ffe = $state(profile.ffe_licence ?? '');
  /* svelte-ignore state_referenced_locally */
  let data = $state<FederationData | null>(profile.federation_data);
  let error = $state('');
  let info = $state('');
  let busy = $state(false);
  const suspended = $derived(profile.status === 'suspended');

  const MESSAGES: Record<string, string> = {
    FIDE_NOT_FOUND: 'Aucune fiche FIDE avec ce numéro. Vérifiez-le.',
    FIDE_UNAVAILABLE: 'Le site de la FIDE ne répond pas. Réessayez plus tard.',
    FIDE_UNREADABLE: 'La fiche FIDE n’a pas pu être lue. Réessayez plus tard.',
    TOO_SOON: 'Patientez une minute avant de relancer la récupération.',
  };
  const rating = (n: number | null | undefined) => (n ? String(n) : '—');
  const day = (iso: string) => formatDate(iso.slice(0, 10));

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    error = info = '';
    const fideId = fide.trim();
    const licence = ffe.trim().toUpperCase();
    if (fideId && !/^\d{1,10}$/.test(fideId)) { error = 'Le numéro FIDE ne contient que des chiffres (10 au maximum).'; return; }
    if (licence && !/^[A-Z0-9]{4,12}$/.test(licence)) { error = 'La licence FFE compte 4 à 12 lettres ou chiffres.'; return; }
    busy = true;
    try {
      await onsave({ fide_id: fideId || null, ffe_licence: licence || null });
      if (fideId) {
        data = await onrefresh();
        info = 'Infos FIDE récupérées.';
      } else if (licence) {
        info = 'Licence FFE enregistrée. La récupération automatique des infos FFE n’est pas encore disponible.';
      } else {
        info = 'Numéros effacés.';
      }
    } catch (err) {
      error = (err instanceof ApiError && MESSAGES[err.code]) || 'Opération impossible. Réessayez.';
    } finally {
      busy = false;
    }
  }
</script>

<form onsubmit={submit} aria-label="Compte officiel d’échecs" novalidate>
  <p class="help">Renseignez votre numéro FIDE si vous en avez un, sinon votre licence FFE. Les deux ? Le site utilise la FIDE en priorité.</p>
  <div class="field"><label for="fide">Numéro FIDE</label><input id="fide" type="text" inputmode="numeric" maxlength="10" bind:value={fide} disabled={suspended} /></div>
  <div class="field"><label for="ffe">Licence FFE</label><input id="ffe" type="text" maxlength="12" autocapitalize="characters" bind:value={ffe} disabled={suspended} /></div>
  <button class="btn primary" type="submit" disabled={suspended || busy}>Enregistrer et récupérer mes infos</button>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  {#if info}<p class="status" role="status">{info}</p>{/if}
</form>

<section class="data" aria-label="Infos de la fédération">
  {#if data}
    <h3>{data.name ?? 'Joueur FIDE'}</h3>
    <ul>
      {#if data.federation}<li>Fédération : {data.federation}</li>{/if}
      {#if data.title}<li>Titre : {data.title}</li>{/if}
      {#if data.birth_year}<li>Année de naissance : {data.birth_year}</li>{/if}
      <li>Classique : <strong>{rating(data.ratings.standard)}</strong></li>
      <li>Rapide : <strong>{rating(data.ratings.rapid)}</strong></li>
      <li>Blitz : <strong>{rating(data.ratings.blitz)}</strong></li>
    </ul>
    <p class="source">Source : {data.source}, récupéré le {day(data.fetched_at)}.
      <a class="out" href={data.source_url} target="_blank" rel="noopener noreferrer">Voir la fiche sur ratings.fide.com</a></p>
  {:else}
    <p class="muted">Aucune donnée récupérée pour l’instant.</p>
  {/if}
</section>

<style>
  form { display: flex; flex-direction: column; gap: 20px; }
  .help, .muted, .source { color: var(--muted); font-size: 14px; margin: 0; }
  .data { margin-top: 24px; padding: 16px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-big); }
  .out { display: flex; align-items: center; min-height: 44px; }
  h3 { margin: 0 0 8px; font-size: 1.1rem; }
  ul { list-style: none; margin: 0 0 12px; padding: 0; display: flex; flex-direction: column; gap: 4px; }
</style>
