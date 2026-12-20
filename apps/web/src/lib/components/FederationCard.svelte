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
    FFE_NOT_FOUND: 'Aucune licence FFE avec ce numéro. Vérifiez-la.',
    FFE_UNAVAILABLE: 'Le site de la FFE ne répond pas. Réessayez plus tard.',
    FFE_UNREADABLE: 'La fiche FFE n’a pas pu être lue. Réessayez plus tard.',
    TOO_SOON: 'Patientez une minute avant de relancer la récupération.',
  };
  const rating = (n: number | null | undefined, status?: string | null) => (n ? `${n}${status ? ` ${status}` : ''}` : '—');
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
      if (!fideId && !licence) {
        info = 'Numéros effacés.';
        return;
      }
      data = await onrefresh();
      const parts: string[] = [];
      if (data.fide && data.ffe) parts.push('Infos FIDE et FFE récupérées.');
      else if (data.fide) parts.push('Infos FIDE récupérées.');
      else if (data.ffe) parts.push('Infos FFE récupérées.');
      if (!fideId && data.fide) {
        // le numéro FIDE a été retrouvé grâce à la licence FFE
        fide = /\/profile\/(\d+)/.exec(data.fide.source_url)?.[1] ?? '';
        if (fide) parts.push(`Numéro FIDE trouvé : ${fide}.`);
      }
      if (!fideId && data.ffe && !data.fide && !data.warnings.some((w) => w.startsWith('FIDE'))) {
        parts.push('Aucune fiche FIDE liée à cette licence.');
      }
      info = parts.join(' ');
    } catch (err) {
      error = (err instanceof ApiError && MESSAGES[err.code]) || 'Opération impossible. Réessayez.';
    } finally {
      busy = false;
    }
  }
</script>

<form onsubmit={submit} aria-label="Compte officiel d’échecs" novalidate>
  <p class="help">Votre licence FFE suffit : si vous êtes aussi à la FIDE, le numéro FIDE est retrouvé tout seul et les deux fiches sont récupérées. Sinon, seule la FFE est lue. Vous pouvez aussi saisir directement votre numéro FIDE.</p>
  <div class="field"><label for="fide">Numéro FIDE</label><input id="fide" type="text" inputmode="numeric" maxlength="10" bind:value={fide} disabled={suspended} /></div>
  <div class="field"><label for="ffe">Licence FFE</label><input id="ffe" type="text" maxlength="12" autocapitalize="characters" bind:value={ffe} disabled={suspended} /></div>
  <button class="btn primary" type="submit" disabled={suspended || busy}>Enregistrer et récupérer mes infos</button>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  {#if info}<p class="status" role="status">{info}</p>{/if}
  {#each data?.warnings ?? [] as w (w)}
    <p class="warn" role="note">{MESSAGES[w] ?? 'Une source n’a pas pu être lue.'}</p>
  {/each}
</form>

<div class="data">
  {#if data && (data.fide || data.ffe)}
    {#if data.fide}
      {@const f = data.fide}
      <section aria-label="Fiche FIDE">
        <h3>{f.name ?? 'Joueur FIDE'}</h3>
        <ul>
          {#if f.federation}<li>Fédération : {f.federation}</li>{/if}
          {#if f.title}<li>Titre : {f.title}</li>{/if}
          {#if f.birth_year}<li>Année de naissance : {f.birth_year}</li>{/if}
          <li>Classique : <strong>{rating(f.ratings.standard)}</strong></li>
          <li>Rapide : <strong>{rating(f.ratings.rapid)}</strong></li>
          <li>Blitz : <strong>{rating(f.ratings.blitz)}</strong></li>
        </ul>
        <p class="source">Source : {f.source}, récupéré le {day(data.fetched_at)}.
          <a class="out" href={f.source_url} target="_blank" rel="noopener noreferrer">Voir la fiche sur ratings.fide.com</a></p>
      </section>
    {/if}
    {#if data.ffe}
      {@const f = data.ffe}
      <section aria-label="Fiche FFE">
        <h3>{f.name ?? 'Joueur FFE'}</h3>
        <ul>
          <li>Licence : {f.licence}{f.affiliation ? ` (type ${f.affiliation})` : ''}</li>
          {#if f.club}<li>Club : {f.club}</li>{/if}
          {#if f.category}<li>Catégorie : {f.category}</li>{/if}
          <li>Classique : <strong>{rating(f.ratings.standard, f.rating_status.standard)}</strong></li>
          <li>Rapide : <strong>{rating(f.ratings.rapid, f.rating_status.rapid)}</strong></li>
          <li>Blitz : <strong>{rating(f.ratings.blitz, f.rating_status.blitz)}</strong></li>
        </ul>
        <p class="source">Source : {f.source}, récupéré le {day(data.fetched_at)}.
          <a class="out" href={f.source_url} target="_blank" rel="noopener noreferrer">Voir la fiche sur echecs.asso.fr</a></p>
      </section>
    {/if}
  {:else}
    <p class="muted">Aucune donnée récupérée pour l’instant.</p>
  {/if}
</div>

<style>
  form { display: flex; flex-direction: column; gap: 20px; }
  .help, .muted, .source { color: var(--muted); font-size: 14px; margin: 0; }
  .data { margin-top: 24px; display: flex; flex-direction: column; gap: 16px; }
  .data section, .data > .muted { padding: 16px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-big); }
  .warn { color: var(--muted); font-size: 14px; margin: 0; }
  .out { display: flex; align-items: center; min-height: 44px; }
  h3 { margin: 0 0 8px; font-size: 1.1rem; }
  ul { list-style: none; margin: 0 0 12px; padding: 0; display: flex; flex-direction: column; gap: 4px; }
</style>
