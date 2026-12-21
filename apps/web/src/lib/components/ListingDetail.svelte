<script lang="ts">
  import Avatar from './Avatar.svelte';
  import CityInput from './CityInput.svelte';
  import { carLabel, formatPrice, listingWhen, routeLabel, seatsLabel } from '../services/listings';
  import { fareLabel } from '../services/fare';
  import type { City, FaresInfo, ListingItem, ListingStatus, MemberCardInfo, PassengerItem, ReplyItem, RequestItem } from '../types';

  let {
    listing, replies, me, onreply, onstatus, ondelete, ondeletereply,
    route = [], fares = null, passengers = [], requests = [], members = {}, searchCities = async () => [],
    onrequest = async () => {}, onaccept = async () => {}, ondecline = async () => {}, onwithdraw = async () => {},
  }: {
    listing: ListingItem; replies: ReplyItem[]; me: { id: string; role: string };
    onreply: (body: string) => Promise<unknown>; onstatus: (s: ListingStatus) => Promise<unknown>;
    ondelete: () => Promise<unknown>; ondeletereply: (id: string) => Promise<unknown>;
    route?: string[]; fares?: FaresInfo | null; passengers?: PassengerItem[]; requests?: RequestItem[];
    members?: Record<string, MemberCardInfo>; searchCities?: (q: string) => Promise<City[]>;
    onrequest?: (r: { city: string; after: number; message?: string }) => Promise<unknown>;
    onaccept?: (id: string) => Promise<unknown>; ondecline?: (id: string) => Promise<unknown>; onwithdraw?: (id: string) => Promise<unknown>;
  } = $props();

  const owner = $derived(listing.user_id === me.id);
  const admin = $derived(me.role === 'admin');
  const closed = $derived(listing.status === 'closed');
  const title = $derived(listing.kind === 'carpool'
    ? (listing.mode === 'request' ? `Recherche de place depuis ${listing.city}` : `Covoiturage au départ de ${listing.city}`)
    : `Hébergement à ${listing.city}`);
  const seatsView = $derived(listing.kind === 'carpool' && listing.mode === 'offer');
  const free = $derived(Math.max(0, listing.seats - passengers.length));
  const mine = $derived(requests.filter((r) => r.user_id === me.id && !owner)[0] ?? null);
  const toTreat = $derived(owner ? requests.filter((r) => r.status === 'pending') : []);
  const canApply = $derived(seatsView && !owner && !closed && !mine && !passengers.some((p) => p.user_id === me.id));
  const rate = $derived(fares ? `${(fares.rate_cents / 100).toFixed(2).replace('.', ',')} € par km` : '');
  const card = (id: string, fallback: string) => members[id] ?? { name: fallback || 'Un membre', avatar_url: null };
  const stopsCount = $derived(Math.max(0, route.length - 1));
  let applying = $state(false);
  let reqCity = $state('');
  let reqAfter = $state('0');
  let reqMsg = $state('');
  async function apply(e: SubmitEvent) {
    e.preventDefault();
    if (!reqCity.trim()) { error = 'Indiquez votre ville de montée.'; return; }
    await run(() => onrequest({ city: reqCity.trim(), after: Number(reqAfter), ...(reqMsg.trim() ? { message: reqMsg.trim() } : {}) }), () => { applying = false; reqCity = reqMsg = ''; reqAfter = '0'; });
  }
  let text = $state('');
  let error = $state('');
  let confirming = $state(false);
  let busy = $state(false);

  async function run(fn: () => Promise<unknown>, after?: () => void) {
    error = '';
    busy = true;
    try {
      await fn();
      after?.();
    } catch (e) {
      error = e instanceof Error ? e.message : 'Erreur inattendue.';
    } finally {
      busy = false;
    }
  }
  function send(e: SubmitEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) { error = 'Écrivez votre réponse.'; return; }
    void run(() => onreply(body), () => (text = ''));
  }
  const canDeleteReply = (r: ReplyItem) => r.user_id === me.id || owner || admin;
</script>

<article>
  <h1>{title}</h1>
  {#if closed}<p class="chip">Clôturée</p>{/if}
  <dl>
    {#if listing.stops?.length}<div><dt>Trajet</dt><dd>{routeLabel(listing.city, listing.stops)}</dd></div>{/if}
    {#if carLabel(listing)}<div><dt>Voiture</dt><dd>{carLabel(listing)}</dd></div>{/if}
    {#if listing.smoking_allowed !== undefined && listing.smoking_allowed !== null}<div><dt>Fumeur</dt><dd>{listing.smoking_allowed ? 'Fumeur accepté' : 'Non-fumeur'}</dd></div>{/if}
    <div><dt>Quand</dt><dd>{listingWhen(listing)}</dd></div>
    <div><dt>{listing.kind === 'carpool' ? 'Places' : 'Couchages'}</dt><dd>{seatsLabel(listing.kind, listing.seats)}</dd></div>
    {#if seatsView && listing.km_cost_cents !== undefined}
      <div><dt>Frais</dt><dd>{fares ? fareLabel({ legs_km: fares.legs_km, km_cost_cents: fares.rate_cents, seats: listing.seats }) : 'Frais à discuter'}</dd></div>
    {:else}
      <div><dt>Prix</dt><dd>{formatPrice(listing.price_cents)}</dd></div>
    {/if}
    <div><dt>Par</dt><dd class="by"><Avatar name={card(listing.user_id, listing.author_name).name} url={card(listing.user_id, listing.author_name).avatar_url} size={28} /> {listing.author_name || 'un membre'}</dd></div>
  </dl>
  {#if listing.description}<p class="desc">{listing.description}</p>{/if}

  {#if seatsView}
    <section aria-labelledby="h-places">
      <h2 id="h-places">Places</h2>
      <ul class="places" aria-label="Places">
        {#each passengers as p (p.request_id)}
          <li class="seat">
            <Avatar name={card(p.user_id, p.name).name} url={card(p.user_id, p.name).avatar_url} size={48} />
            <span class="nm">{card(p.user_id, p.name).name}</span>
            <span class="sub">monte à {p.city}</span>
            {#if fares?.passengers[p.user_id] !== undefined}<span class="sub">{formatPrice(fares.passengers[p.user_id]!)}</span>{/if}
          </li>
        {/each}
        {#each Array.from({ length: free }, (_, i) => i) as i (i)}
          <li class="seat">
            {#if canApply}
              <button class="plus" type="button" aria-label="Proposer ma candidature pour une place libre" onclick={() => (applying = true)}>+</button>
            {:else}
              <span class="plus empty" aria-hidden="true"></span>
            {/if}
          </li>
        {/each}
      </ul>
      {#if !canApply || free === 0}<p class="note">{free === 0 ? 'Voiture complète.' : `${free} place${free > 1 ? 's' : ''} libre${free > 1 ? 's' : ''}`}</p>{/if}

      {#if mine?.status === 'pending'}
        <p class="note">Votre candidature à {mine.city} est en attente de validation.</p>
        <button class="btn" type="button" disabled={busy} onclick={() => run(() => onwithdraw(mine.id))}>Retirer ma candidature</button>
      {:else if mine?.status === 'declined'}
        <p class="note">Votre candidature à {mine.city} n’a pas été retenue.</p>
      {/if}

      {#if canApply && applying}
        <form onsubmit={apply} novalidate aria-label="Candidature">
          <CityInput id="req-city" label="Votre ville de montée" value={reqCity} onchange={(v) => (reqCity = v)} search={searchCities} />
          <label for="req-after">Je monte après</label>
          <select id="req-after" bind:value={reqAfter}>
            {#each route.slice(0, stopsCount) as point, i (i)}<option value={String(i)}>{point}</option>{/each}
          </select>
          <label for="req-msg">Message (facultatif)</label>
          <textarea id="req-msg" rows="2" maxlength="300" bind:value={reqMsg}></textarea>
          <button class="btn primary" type="submit" disabled={busy}>Envoyer ma candidature</button>
        </form>
      {/if}
    </section>

    {#if toTreat.length}
      <section class="box" aria-label={`Candidatures en attente (${toTreat.length})`}>
        <h2>Candidatures en attente ({toTreat.length})</h2>
        <ul class="reqs">
          {#each toTreat as r (r.id)}
            <li>
              <div class="line"><Avatar name={card(r.user_id, r.author_name).name} url={card(r.user_id, r.author_name).avatar_url} size={40} />
                <div><strong>{card(r.user_id, r.author_name).name}</strong><br /><span class="sub">monte à {r.city}, après {route[Math.min(r.after_index, Math.max(0, stopsCount - 1))] ?? listing.city}</span></div></div>
              {#if r.message}<p>{r.message}</p>{/if}
              <div class="actions">
                <button class="btn primary" type="button" disabled={busy} aria-label={`Valider la candidature de ${card(r.user_id, r.author_name).name}`} onclick={() => run(() => onaccept(r.id))}>Valider</button>
                <button class="btn" type="button" disabled={busy} aria-label={`Refuser la candidature de ${card(r.user_id, r.author_name).name}`} onclick={() => run(() => ondecline(r.id))}>Refuser</button>
              </div>
            </li>
          {/each}
        </ul>
      </section>
    {/if}

    {#if fares}
      <section class="box" aria-label="Frais par personne">
        <h2>Frais par personne</h2>
        <p class="note">Coût partagé : {rate}, réparti entre les personnes à bord (conducteur compris) sur chaque tronçon.</p>
        <ul class="fare">
          {#each fares.full_car as cents, i (i)}
            <li><span>Depuis {route[i]}</span><strong>{formatPrice(cents)}</strong></li>
          {/each}
        </ul>
        <p class="note">Montants si la voiture est pleine ; ils baissent à chaque passager validé.</p>
        {#if passengers.length}
          <ul class="fare">
            {#each passengers as p (p.request_id)}
              <li><span>{card(p.user_id, p.name).name} · {p.city}</span><strong>{formatPrice(fares.passengers[p.user_id] ?? 0)}</strong></li>
            {/each}
          </ul>
        {/if}
      </section>
    {/if}
  {/if}

  {#if owner || admin}
    <div class="actions">
      {#if owner}
        {#if closed}
          <button class="btn" type="button" disabled={busy} onclick={() => run(() => onstatus('active'))}>Rouvrir l’annonce</button>
        {:else}
          <button class="btn" type="button" disabled={busy} onclick={() => run(() => onstatus('closed'))}>Clôturer l’annonce</button>
        {/if}
      {/if}
      {#if confirming}
        <button class="btn danger" type="button" disabled={busy} onclick={() => run(ondelete)}>Confirmer la suppression</button>
        <button class="btn" type="button" onclick={() => (confirming = false)}>Annuler</button>
      {:else}
        <button class="btn" type="button" onclick={() => (confirming = true)}>Supprimer l’annonce</button>
      {/if}
    </div>
  {/if}

  <section aria-labelledby="h-rep">
    <h2 id="h-rep">Réponses ({replies.length})</h2>
    <ul>
      {#each replies as r (r.id)}
        <li>
          <div class="who">{r.author_name || 'Un membre'}</div>
          <p>{r.body}</p>
          {#if canDeleteReply(r)}
            <button class="link" type="button" disabled={busy} aria-label={`Supprimer la réponse de ${r.author_name || 'un membre'}`} onclick={() => run(() => ondeletereply(r.id))}>Supprimer</button>
          {/if}
        </li>
      {/each}
    </ul>
    {#if closed}
      <p class="note">Cette annonce est clôturée : plus de réponses possibles.</p>
    {:else}
      <form onsubmit={send} novalidate>
        <label for="rep">Votre réponse</label>
        <textarea id="rep" rows="3" maxlength="1000" bind:value={text}></textarea>
        <p class="note">Ne publiez ni téléphone ni adresse précise : les réponses sont visibles de tous les membres.</p>
        <button class="btn primary" type="submit" disabled={busy}>Répondre</button>
      </form>
    {/if}
  </section>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</article>

<style>
  article { display: flex; flex-direction: column; gap: 20px; max-width: 720px; }
  h1 { font-size: clamp(24px, 5vw, 36px); overflow-wrap: anywhere; }
  dl { display: grid; gap: 4px; margin: 0; }
  dl div { display: flex; gap: 16px; padding: 10px 0; border-bottom: 1px solid var(--border); }
  dt { width: 90px; color: var(--muted); font-size: 14px; }
  dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
  .desc { white-space: pre-line; overflow-wrap: anywhere; margin: 0; }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; }
  ul { list-style: none; margin: 0 0 16px; padding: 0; display: flex; flex-direction: column; gap: 10px; }
  li { padding: 12px; border: 1px solid var(--border); border-radius: 10px; }
  li p { margin: 4px 0; white-space: pre-line; overflow-wrap: anywhere; }
  .who { font-weight: 700; font-size: 14px; }
  .note { color: var(--muted); font-size: 14px; margin: 0; }
  form { display: flex; flex-direction: column; gap: 8px; }
  label { font-weight: 700; font-size: 14px; }
  textarea { padding: 8px 12px; border: 1px solid var(--field-border); border-radius: 10px; background: var(--field); color: inherit; font: inherit; width: 100%; }
  .link { background: none; border: 0; color: var(--accent-text); text-decoration: underline; min-height: 44px; padding: 0 4px; cursor: pointer; font: inherit; }
  .btn { align-self: flex-start; }
  .by { display: flex; align-items: center; gap: 8px; }
  .places { flex-direction: row; flex-wrap: wrap; gap: 14px; margin: 8px 0; }
  .seat { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 8px; border: 0; width: 110px; text-align: center; }
  .nm { font-weight: 700; font-size: 14px; overflow-wrap: anywhere; }
  .sub { color: var(--muted); font-size: 13px; overflow-wrap: anywhere; }
  .plus { width: 48px; height: 48px; border-radius: 50%; border: 2px dashed var(--field-border); background: none; color: var(--accent-text); font: inherit; font-size: 26px; line-height: 1; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
  .plus.empty { cursor: default; opacity: .5; }
  button.plus { min-width: 48px; min-height: 48px; }
  select { min-height: 44px; padding: 8px 12px; border: 1px solid var(--field-border); border-radius: 10px; background: var(--field); color: inherit; font: inherit; }
  .box { padding: 16px; border: 1px solid var(--border); border-radius: 12px; display: flex; flex-direction: column; gap: 10px; }
  .box h2, section h2 { font-size: 18px; margin: 0; }
  .reqs li { display: flex; flex-direction: column; gap: 8px; }
  .line { display: flex; align-items: center; gap: 12px; }
  .fare li { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border: 0; border-bottom: 1px solid var(--border); border-radius: 0; }
</style>
