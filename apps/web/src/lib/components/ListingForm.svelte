<script lang="ts">
  import { kindLabels, parseEuros } from '../services/listings';
  import type { ListingInput, ListingKind, ListingMode } from '../types';

  let { kind, event, onsubmit }: {
    kind: ListingKind; event: { start_date: string; end_date: string }; onsubmit: (i: ListingInput) => Promise<unknown>;
  } = $props();

  const housing = $derived(kind === 'housing');
  /* svelte-ignore state_referenced_locally */
  let city = $state('');
  /* svelte-ignore state_referenced_locally */
  let from = $state(kind === 'housing' ? addDays(event.start_date, -1) : event.start_date);
  /* svelte-ignore state_referenced_locally */
  let to = $state(event.end_date);
  let time = $state('');
  let seats = $state('1');
  let price = $state('');
  let description = $state('');
  let mode = $state<ListingMode>('offer');
  let error = $state('');
  let busy = $state(false);

  function addDays(iso: string, n: number) {
    return new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
  }

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    error = '';
    const n = Number(seats);
    const max = housing ? 20 : 8;
    if (!city.trim()) return void (error = housing ? 'Indiquez la ville ou le quartier.' : 'Indiquez la ville de départ.');
    if (!from) return void (error = 'Indiquez la date.');
    if (housing && (!to || to < from)) return void (error = 'La date de fin doit suivre la date de début.');
    if (!Number.isInteger(n) || n < 1 || n > max) return void (error = `Le nombre doit être entre 1 et ${max}.`);
    const cents = parseEuros(price);
    if (cents === null) return void (error = 'Montant invalide (exemple : 12,50).');
    const input: ListingInput = { kind, mode: housing ? 'offer' : mode, city: city.trim(), date_from: from, seats: n };
    if (housing) input.date_to = to;
    if (!housing && time) input.depart_time = time;
    if (cents !== undefined) input.price_cents = cents;
    if (description.trim()) input.description = description.trim();
    busy = true;
    try {
      await onsubmit(input);
    } catch (err) {
      error = err instanceof Error ? err.message : 'Erreur inattendue.';
    } finally {
      busy = false;
    }
  }
</script>

<form onsubmit={submit} novalidate aria-label={kindLabels[kind].propose}>
  {#if !housing}
    <fieldset>
      <legend>Type d’annonce</legend>
      <label class="radio"><input type="radio" name="mode" value="offer" bind:group={mode} /> Je propose des places</label>
      <label class="radio"><input type="radio" name="mode" value="request" bind:group={mode} /> Je cherche une place</label>
    </fieldset>
  {/if}
  <div class="f"><label for="city">{housing ? 'Ville ou quartier' : 'Ville de départ'}</label><input id="city" maxlength="100" bind:value={city} /></div>
  {#if housing}
    <div class="row">
      <div class="f"><label for="du">Du</label><input id="du" type="date" bind:value={from} /></div>
      <div class="f"><label for="au">Au</label><input id="au" type="date" bind:value={to} /></div>
    </div>
  {:else}
    <div class="row">
      <div class="f"><label for="date">Date</label><input id="date" type="date" bind:value={from} /></div>
      <div class="f"><label for="time">Heure de départ</label><input id="time" type="time" bind:value={time} /></div>
    </div>
  {/if}
  <div class="row">
    <div class="f"><label for="seats">{housing ? 'Couchages' : 'Places'}</label><input id="seats" inputmode="numeric" bind:value={seats} /></div>
    <div class="f"><label for="price">{housing ? 'Prix par nuit (€)' : 'Participation aux frais (€)'}</label><input id="price" inputmode="decimal" placeholder="Vide = à discuter, 0 = gratuit" bind:value={price} /></div>
  </div>
  <div class="f"><label for="desc">Description</label><textarea id="desc" rows="4" maxlength="1000" bind:value={description}></textarea></div>
  <p class="hint">Ne publiez ni téléphone ni adresse précise : les échanges se font par les réponses à l’annonce.</p>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  <button class="btn primary" type="submit" disabled={busy}>Publier l’annonce</button>
</form>

<style>
  form { display: flex; flex-direction: column; gap: 16px; max-width: 560px; }
  .f { display: flex; flex-direction: column; gap: 4px; min-width: 0; flex: 1; }
  .row { display: flex; gap: 12px; flex-wrap: wrap; }
  label { font-weight: 700; font-size: 14px; }
  input:not([type='radio']), textarea { min-height: 44px; padding: 8px 12px; border: 1px solid var(--field-border); border-radius: 10px; background: var(--field); color: inherit; width: 100%; font: inherit; }
  fieldset { border: 0; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 8px; }
  legend { font-weight: 700; font-size: 14px; margin-bottom: 4px; }
  .radio { display: flex; align-items: center; gap: 8px; min-height: 44px; font-weight: 400; font-size: 16px; }
  .hint { color: var(--muted); font-size: 14px; margin: 0; }
  .btn { align-self: flex-start; }
</style>
