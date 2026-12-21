<script lang="ts">
  import CityInput from './CityInput.svelte';
  import { CAR_TYPES, carTypeLabels, formatPrice, kindLabels, parseEuros } from '../services/listings';
  import type { CarType, City, FarePreview, ListingInput, ListingKind, ListingMode } from '../types';

  const MAX_STOPS = 5;
  let { kind, event, onsubmit, searchCities = async () => [], previewFares, previewDebounceMs = 500 }: {
    kind: ListingKind; event: { start_date: string; end_date: string }; onsubmit: (i: ListingInput) => Promise<unknown>;
    searchCities?: (q: string) => Promise<City[]>;
    previewFares?: (i: { city: string; stops: string[]; seats: number; kmCostCents: number }) => Promise<FarePreview>;
    previewDebounceMs?: number;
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
  let kmCost = $state('0,15');
  let carModel = $state('');
  let carType = $state<CarType>('thermal');
  let smoking = $state(false);
  let description = $state('');
  let mode = $state<ListingMode>('offer');
  // Chaque étape a un identifiant stable : retirer l'une ne mélange pas le texte des autres.
  let stops = $state<{ key: number; value: string }[]>([]);
  let nextKey = 0;
  const addStop = () => { if (stops.length < MAX_STOPS) stops.push({ key: nextKey++, value: '' }); };
  const removeStop = (key: number) => { stops = stops.filter((s) => s.key !== key); };
  // Estimation du prix par place : mêmes distances et même partage que l'annonce publiée.
  let preview = $state<{ state: 'idle' | 'loading' | 'ok' | 'none'; fare?: number; km?: number }>({ state: 'idle' });
  let ticket = 0;
  $effect(() => {
    const start = city.trim();
    const steps = stops.map((x) => x.value.trim()).filter(Boolean);
    const n = Number(seats);
    const perKm = parseEuros(kmCost);
    const ok = !!previewFares && !housing && mode === 'offer' && start.length >= 2 && Number.isInteger(n) && n >= 1 && n <= 8 && typeof perKm === 'number' && perKm <= 100;
    const mine = ++ticket;
    if (!ok) { preview = { state: 'idle' }; return; }
    preview = { state: 'loading' };
    const t = setTimeout(async () => {
      try {
        const r = await previewFares!({ city: start, stops: steps, seats: n, kmCostCents: perKm as number });
        if (mine !== ticket) return;
        preview = r.legs_km && r.full_car ? { state: 'ok', fare: r.full_car[0]!, km: r.legs_km.reduce((a, b) => a + b, 0) } : { state: 'none' };
      } catch {
        if (mine === ticket) preview = { state: 'none' };
      }
    }, previewDebounceMs);
    return () => clearTimeout(t);
  });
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
    const cents = housing ? parseEuros(price) : undefined;
    if (cents === null) return void (error = 'Montant invalide (exemple : 12,50).');
    const perKm = !housing && mode === 'offer' ? parseEuros(kmCost) : undefined;
    if (perKm === null || (perKm ?? 0) > 100 || kmCost.trim() === '') return void (error = 'Coût par km invalide (exemple : 0,15 ; 1 € maximum).');
    const input: ListingInput = { kind, mode: housing ? 'offer' : mode, city: city.trim(), date_from: from, seats: n };
    if (housing) input.date_to = to;
    if (!housing && time) input.depart_time = time;
    if (cents !== undefined) input.price_cents = cents;
    if (perKm !== undefined) input.km_cost_cents = perKm;
    if (!housing && mode === 'offer') {
      if (carModel.trim()) input.car_model = carModel.trim();
      input.car_type = carType;
      input.smoking_allowed = smoking;
    }
    const steps = stops.map((x) => x.value.trim()).filter(Boolean);
    if (!housing && steps.length) input.stops = steps;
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
  <div class="f"><CityInput id="city" label={housing ? 'Ville ou quartier' : 'Ville de départ'} value={city} onchange={(v) => (city = v)} search={searchCities} /></div>
  {#if !housing}
    {#each stops as st, i (st.key)}
      <div class="stop">
        <div class="f"><CityInput id={`stop-${st.key}`} label={`Étape ${i + 1}`} value={st.value} onchange={(v) => (st.value = v)} search={searchCities} /></div>
        <button class="btn" type="button" aria-label={`Retirer l’étape ${i + 1}`} onclick={() => removeStop(st.key)}>Retirer</button>
      </div>
    {/each}
    {#if stops.length < MAX_STOPS}
      <button class="btn add" type="button" onclick={addStop}>Ajouter une étape</button>
    {/if}
    {#if stops.length}<p class="hint">Étapes dans l’ordre du trajet, avant l’arrivée au tournoi.</p>{/if}
  {/if}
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
    {#if housing}
      <div class="f"><label for="price">Prix par nuit (€)</label><input id="price" inputmode="decimal" placeholder="Vide = à discuter, 0 = gratuit" bind:value={price} /></div>
    {:else if mode === 'offer'}
      <div class="f"><label for="kmcost">Coût par km (€)</label><input id="kmcost" inputmode="decimal" bind:value={kmCost} /></div>
    {/if}
  </div>
  {#if !housing && mode === 'offer'}
    <fieldset class="car">
      <legend>Voiture</legend>
      <div class="f"><label for="carmodel">Voiture (marque et modèle)</label><input id="carmodel" maxlength="60" autocomplete="off" placeholder="Facultatif, ex. Renault Zoé" bind:value={carModel} /></div>
      <div class="f"><label for="cartype">Motorisation</label>
        <select id="cartype" bind:value={carType}>{#each CAR_TYPES as t (t)}<option value={t}>{carTypeLabels[t]}</option>{/each}</select></div>
      <label class="check"><input type="checkbox" bind:checked={smoking} /> Fumeur accepté dans la voiture</label>
    </fieldset>
  {/if}
  {#if !housing && mode === 'offer' && previewFares && preview.state !== 'idle'}
    <p class="estimate" role="status">
      {#if preview.state === 'loading'}Calcul du prix par place…
      {:else if preview.state === 'ok'}Prix estimé : <strong>{preview.fare === 0 ? 'Gratuit' : `${formatPrice(preview.fare!)} par personne`}</strong> ({preview.km} km de {city.trim()} au tournoi, voiture pleine).
      {:else}Distances indisponibles pour le moment : le prix sera calculé après publication si possible.{/if}
    </p>
  {/if}
  {#if !housing && mode === 'offer'}<p class="hint">Les distances sont calculées par la route ; chaque tronçon est partagé entre les personnes à bord, conducteur compris. Les frais par personne s’affichent dans l’annonce.</p>{/if}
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
  .car { border: 1px solid var(--border); border-radius: 12px; padding: 12px 16px; display: flex; flex-direction: column; gap: 12px; margin: 0; }
  .car legend { padding: 0 6px; font-weight: 700; }
  .check { display: flex; align-items: center; gap: 10px; min-height: 44px; }
  .check input { width: 22px; height: 22px; }
  select { min-height: 44px; padding: 8px 12px; border: 1px solid var(--field-border); border-radius: 10px; background: var(--field); color: inherit; font: inherit; }
  .estimate { margin: 0; padding: 10px 12px; border: 1px solid var(--border); border-radius: 10px; }
  .hint { color: var(--muted); font-size: 14px; margin: 0; }
  .btn { align-self: flex-start; }
  .stop { display: flex; gap: 8px; align-items: flex-end; }
  .stop .btn { margin-bottom: 0; }
</style>
