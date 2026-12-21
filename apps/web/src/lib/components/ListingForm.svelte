<script lang="ts">
  import CityInput from './CityInput.svelte';
  import { CAR_TYPES, carTypeLabels, formatPrice, kindLabels, parseEuros } from '../services/listings';
  import { PHOTO_OTHERS_MAX, checkPhotoFile } from '../services/photos';
  import type { CarType, City, FarePreview, ListingInput, ListingKind, ListingMode } from '../types';

  const MAX_STOPS = 5;
  let { kind, event, onsubmit, searchCities = async () => [], previewFares, previewDebounceMs = 500 }: {
    kind: ListingKind; event: { start_date: string; end_date: string }; onsubmit: (i: ListingInput, photos?: File[]) => Promise<unknown>;
    searchCities?: (q: string) => Promise<City[]>;
    previewFares?: (i: { city: string; stops: string[]; seats: number; kmCostCents: number }) => Promise<FarePreview>;
    previewDebounceMs?: number;
  } = $props();

  const housing = $derived(kind === 'housing');
  /* svelte-ignore state_referenced_locally */
  let city = $state('');
  let district = $state('');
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
  let address = $state('');
  let bedrooms = $state('1');
  let beds = $state('1');
  let area = $state('');
  type Pic = { key: number; file: File; url: string };
  let main = $state<Pic | null>(null);
  let others = $state<Pic[]>([]);
  let picError = $state('');
  let picKey = 0;
  const makePic = (file: File): Pic => ({ key: picKey++, file, url: typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : '' });
  const dropPic = (p: Pic) => { if (p.url && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(p.url); };
  function pickMain(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    picError = '';
    if (!f) return;
    const bad = checkPhotoFile(f);
    if (bad) { picError = bad; return; }
    if (main) dropPic(main);
    main = makePic(f);
  }
  function pickOthers(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const files = [...(input.files ?? [])];
    input.value = '';
    picError = '';
    for (const f of files) {
      const bad = checkPhotoFile(f);
      if (bad) { picError = bad; continue; }
      if (others.length >= PHOTO_OTHERS_MAX) { picError = `${PHOTO_OTHERS_MAX} photos supplémentaires au plus.`; break; }
      others.push(makePic(f));
    }
  }
  const removeMain = () => { if (main) dropPic(main); main = null; };
  const removeOther = (key: number) => { const p = others.find((x) => x.key === key); if (p) dropPic(p); others = others.filter((x) => x.key !== key); };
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

  const intOf = (raw: string): number | null => (/^-?\d{1,4}$/.test(raw.trim()) ? Number(raw.trim()) : null);
  function addDays(iso: string, n: number) {
    return new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
  }

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    error = '';
    const n = Number(seats);
    const max = housing ? 20 : 8;
    if (!city.trim()) return void (error = housing ? 'Indiquez la ville.' : 'Indiquez la ville de départ.');
    if (!from) return void (error = 'Indiquez la date.');
    if (housing && address.trim().length < 5) return void (error = 'Indiquez l’adresse du logement.');
    if (housing && (!to || to <= from)) return void (error = 'La date de fin doit être au moins une nuit après le début.');
    if (!Number.isInteger(n) || n < 1 || n > max) return void (error = `Le nombre doit être entre 1 et ${max}.`);
    const nBed = housing ? intOf(bedrooms) : 0;
    const nBeds = housing ? intOf(beds) : 1;
    const m2 = housing && area.trim() !== '' ? intOf(area) : undefined;
    if (housing && (nBed === null || nBed < 0 || nBed > 20)) return void (error = 'Chambres : entre 0 et 20.');
    if (housing && (nBeds === null || nBeds < 1 || nBeds > 30)) return void (error = 'Lits : entre 1 et 30.');
    if (housing && m2 !== undefined && (m2 === null || m2 < 5 || m2 > 1000)) return void (error = 'Surface : entre 5 et 1000 m².');
    if (housing && !main && others.length) return void (error = 'Ajoutez d’abord la photo principale.');
    const cents = housing ? parseEuros(price) : undefined;
    if (cents === null) return void (error = 'Montant invalide (exemple : 12,50).');
    const perKm = !housing && mode === 'offer' ? parseEuros(kmCost) : undefined;
    if (perKm === null || (perKm ?? 0) > 100 || kmCost.trim() === '') return void (error = 'Coût par km invalide (exemple : 0,15 ; 1 € maximum).');
    const input: ListingInput = { kind, mode: housing ? 'offer' : mode, city: city.trim(), date_from: from, seats: n };
    if (district.trim()) input.district = district.trim();
    if (housing) {
      input.date_to = to;
      input.address = address.trim();
      input.bedrooms = nBed as number;
      input.beds = nBeds as number;
      if (m2 !== undefined) input.area_m2 = m2 as number;
    }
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
      if (housing) await onsubmit(input, [...(main ? [main.file] : []), ...others.map((p) => p.file)]);
      else await onsubmit(input);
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
  <div class="f"><CityInput id="city" label={housing ? 'Ville' : 'Ville de départ'} value={city} onchange={(v) => (city = v)} search={searchCities} /></div>
  <div class="f"><label for="district">Quartier (facultatif)</label><input id="district" autocomplete="off" maxlength="80" placeholder="Ex. : Part-Dieu, Croix-Rousse" bind:value={district} /></div>
  {#if housing}
    <div class="f"><label for="addr">Adresse du logement</label><input id="addr" autocomplete="off" maxlength="200" placeholder="Numéro, rue, code postal, ville" bind:value={address} />
      <p class="hint">Visible seulement de vous et des invités dont vous validez la candidature. Les autres membres ne voient que la ville et le quartier.</p></div>
  {/if}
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
      <div class="f"><label for="price">Prix par nuit et par personne (€)</label><input id="price" inputmode="decimal" placeholder="Vide = à discuter, 0 = gratuit" bind:value={price} /></div>
    {:else if mode === 'offer'}
      <div class="f"><label for="kmcost">Coût par km (€)</label><input id="kmcost" inputmode="decimal" bind:value={kmCost} /></div>
    {/if}
  </div>
  {#if housing}
    <div class="row">
      <div class="f"><label for="bedrooms">Chambres</label><input id="bedrooms" inputmode="numeric" bind:value={bedrooms} /></div>
      <div class="f"><label for="beds">Lits</label><input id="beds" inputmode="numeric" bind:value={beds} /></div>
      <div class="f"><label for="area">Surface (m², facultatif)</label><input id="area" inputmode="numeric" bind:value={area} /></div>
    </div>
    <fieldset class="photos">
      <legend>Photos</legend>
      <div class="f">
        <label for="pic-main">Photo principale</label>
        <input id="pic-main" type="file" accept="image/jpeg,image/png,image/webp" onchange={pickMain} />
        {#if main}
          <div class="thumb">
            <!-- svelte-ignore a11y_img_redundant_alt -->
            {#if main.url}<img src={main.url} alt="Aperçu de la photo principale" />{:else}<span>{main.file.name}</span>{/if}
            <button class="btn" type="button" onclick={removeMain}>Retirer la photo principale</button>
          </div>
        {/if}
      </div>
      <div class="f">
        <label for="pic-others">Autres photos (8 au plus)</label>
        <input id="pic-others" type="file" multiple accept="image/jpeg,image/png,image/webp" onchange={pickOthers} />
        {#if others.length}
          <ul class="thumbs">
            {#each others as p, i (p.key)}
              <li class="thumb">
                <!-- svelte-ignore a11y_img_redundant_alt -->
                {#if p.url}<img src={p.url} alt={`Aperçu de l’autre photo ${i + 1}`} />{:else}<span>{p.file.name}</span>{/if}
                <button class="btn" type="button" onclick={() => removeOther(p.key)}>Retirer l’autre photo {i + 1}</button>
              </li>
            {/each}
          </ul>
        {/if}
      </div>
      <p class="hint">JPEG, PNG ou WebP, réduites automatiquement à 1280 px. Visibles des membres connectés.</p>
      {#if picError}<p class="error" role="alert">{picError}</p>{/if}
    </fieldset>
  {/if}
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
  <p class="hint">{housing ? 'Ne publiez ni téléphone ni e-mail dans la description : les échanges se font par les réponses à l’annonce.' : 'Ne publiez ni téléphone ni adresse précise : les échanges se font par les réponses à l’annonce.'}</p>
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
  .photos { border: 1px solid var(--border); border-radius: 12px; padding: 12px 16px; margin: 0; gap: 12px; }
  .photos legend { padding: 0 6px; }
  input[type='file'] { min-height: 44px; padding: 8px 0; border: 0; background: none; }
  .thumb { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .thumb img { width: 96px; height: 72px; object-fit: cover; border-radius: 8px; border: 1px solid var(--border); }
  .thumbs { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  .estimate { margin: 0; padding: 10px 12px; border: 1px solid var(--border); border-radius: 10px; }
  .hint { color: var(--muted); font-size: 14px; margin: 0; }
  .btn { align-self: flex-start; }
  .stop { display: flex; gap: 8px; align-items: flex-end; }
  .stop .btn { margin-bottom: 0; }
</style>
