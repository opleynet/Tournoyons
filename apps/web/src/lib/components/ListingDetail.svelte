<script lang="ts">
  import { formatPrice, listingWhen, routeLabel, seatsLabel } from '../services/listings';
  import type { ListingItem, ListingStatus, ReplyItem } from '../types';

  let { listing, replies, me, onreply, onstatus, ondelete, ondeletereply }: {
    listing: ListingItem; replies: ReplyItem[]; me: { id: string; role: string };
    onreply: (body: string) => Promise<unknown>; onstatus: (s: ListingStatus) => Promise<unknown>;
    ondelete: () => Promise<unknown>; ondeletereply: (id: string) => Promise<unknown>;
  } = $props();

  const owner = $derived(listing.user_id === me.id);
  const admin = $derived(me.role === 'admin');
  const closed = $derived(listing.status === 'closed');
  const title = $derived(listing.kind === 'carpool'
    ? (listing.mode === 'request' ? `Recherche de place depuis ${listing.city}` : `Covoiturage au départ de ${listing.city}`)
    : `Hébergement à ${listing.city}`);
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
    <div><dt>Quand</dt><dd>{listingWhen(listing)}</dd></div>
    <div><dt>{listing.kind === 'carpool' ? 'Places' : 'Couchages'}</dt><dd>{seatsLabel(listing.kind, listing.seats)}</dd></div>
    <div><dt>Prix</dt><dd>{formatPrice(listing.price_cents)}</dd></div>
    <div><dt>Par</dt><dd>{listing.author_name || 'un membre'}</dd></div>
  </dl>
  {#if listing.description}<p class="desc">{listing.description}</p>{/if}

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
</style>
