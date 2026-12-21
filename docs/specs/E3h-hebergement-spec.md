# E3h — Hébergement : fiche du logement, photos, candidatures

Même fonctionnement que le covoiturage (E3c) : on publie une annonce, les membres candidatent, l'auteur valide ou refuse, les invités validés s'affichent avec leur avatar. Réservé aux membres connectés et actifs.

## Fiche du logement (E3H-01 à 04)
- **E3H-01 Caractéristiques** (annonce d'hébergement uniquement) : **adresse** (5 à 200 car., obligatoire, privée), **chambres** (0 à 20 ; 0 = studio, obligatoire), **lits** (1 à 30, obligatoire), **surface** en m² (5 à 1000, facultative), **couchages** offerts (1 à 20), **prix par nuit et par personne** (facultatif : vide = à discuter, 0 = gratuit, 1 000 € max). Dates : la fin doit être **au moins une nuit** après le début. Tous ces champs sont refusés pour un covoiturage.
- **E3H-02 Adresse privée** : stockée à part (`listing_addresses`), lue seulement par l'**auteur** et par les **invités dont la candidature est validée**. Jamais dans les listes, la recherche ni la fiche vue par un autre membre ou par un candidat en attente. Les autres voient la ville ou le quartier saisi comme « ville ». La règle est tenue par l'API **et** par la base (RLS).
- **E3H-03 Photos** : jusqu'à **9** photos, la première est la **principale**. JPEG, PNG ou WebP, redimensionnées dans le navigateur (1280 px max, 500 Ko max), envoyées dans le stockage `listing-photos`, dossier du membre. L'API n'accepte que des adresses du stockage **de ce projet** (hôte compris), dans le dossier de l'auteur (sinon 400) ; la base vérifie aussi le chemin et le dossier de l'auteur (pas l'hôte, qu'elle ne connaît pas). Réservé aux hébergements.
- **E3H-04 Listes** : la liste des hébergements (page Hébergement, colonne de la fiche tournoi) montre la **vignette de la photo principale** (ou un cadre vide), les chambres, lits et la surface.

## Candidatures (E3H-05 à 09)
- **E3H-05 Candidater** : l'invité indique **arrivée**, **départ** (dans les dates de l'annonce, au moins une nuit), **nombre de couchages** (1 à ceux de l'annonce) et un message facultatif (300 car.). Une seule candidature ouverte (en attente ou validée) par membre et par annonce ; pas sur sa propre annonce ; annonce active ; hébergement seulement (sinon 409).
- **E3H-06 Capacité par nuit** : à chaque nuit de la période demandée, couchages déjà validés + demandés ≤ couchages de l'annonce, sinon 409 `LISTING_FULL`. Revérifié, de façon **atomique**, à la validation (fonction SQL `accept_stay_request`).
- **E3H-07 Valider / refuser / retirer** : mêmes règles que le covoiturage (l'auteur valide ou refuse une candidature en attente ; le candidat retire la sienne ; déjà traitée 409 ; annonce clôturée 409).
- **E3H-08 Total du séjour** : prix × nuits × couchages, affiché à l'auteur et à chaque invité validé (prix vide : « à discuter »). Estimation en direct dans le formulaire de candidature.
- **E3H-09 Fiche de l'annonce** : galerie (photo principale et autres), caractéristiques, invités validés avec avatar, dates et couchages, bouton « + » pour candidater tant qu'il reste des couchages, panneau « Candidatures en attente » pour l'auteur, adresse pour l'auteur et les invités validés.

## Historique et sécurité (E3H-10, 11)
- **E3H-10** Les candidatures d'hébergement apparaissent dans « Mes candidatures » ; les séjours validés d'un tournoi terminé dans « Mes trajets passés ».
- **E3H-11** Texte nettoyé (balises retirées, rendu en texte) ; aucun téléphone ni e-mail ; les photos ne sont proposées que par l'API aux membres connectés (le stockage est public par adresse non devinable, comme les avatars) ; l'auteur peut supprimer l'annonce.

## API
- `POST /events/:id/listings` : champs en plus pour `kind: housing` : `address`, `bedrooms`, `beds`, `area_m2?`, `photos?: string[]`.
- `GET /listings/:id` (hébergement) : `{ listing, replies, route: [], fares: null, passengers: [], requests: [], members, stay: { address, guests[], requests[], full } }` ; `stay` vaut `null` pour un covoiturage. `guests[]` : `{request_id,user_id,name,arrive,depart,guests,nights,total_cents}` ; `address` vaut `null` hors auteur et invités validés.
- `POST /listings/:id/stay-requests` `{arrive, depart, guests, message?}` ; `POST /stay-requests/:id/accept|decline` ; `DELETE /stay-requests/:id`.
- `GET /listings?kind=housing` renvoie en plus `photos`, `bedrooms`, `beds`, `area_m2`.

## Base
Migrations `0023` (tout) et `0024` (lecture de ses propres fichiers dans le stockage) : colonnes `bedrooms`, `beds`, `area_m2`, `photos` ; tables `listing_addresses` et `stay_requests` (RLS) ; fonction `accept_stay_request` ; `search_listings` et `my_history` étendues ; stockage `listing-photos`.

## Hors périmètre (à décider plus tard)
Modification d'une annonce existante (seul le statut change), nettoyage des fichiers du stockage à la suppression d'une annonce, notifications (E6), disponibilité par nuit affichée sous forme de calendrier.

## Évolution E3h2 : ville / quartier et total réservé

- **E3H-12** Ville obligatoire et quartier facultatif (≤ 80 caractères, nettoyé des balises) séparés, pour le covoiturage (ville de départ) comme pour l'hébergement. Colonne `listings.district` (migration 0026), renvoyée par `search_listings`. Affichage « Lyon (Part-Dieu) ».
- **E3H-13** Le total du séjour (prix × nuits × couchages) n'est visible que de l'hébergeur et de l'invité validé concerné ; les autres membres ne voient que le prix par nuit et par personne. Aucun « total estimé » dans le formulaire de candidature avant validation. L'API renvoie `total_cents: null` aux autres.

Tests : API T2050–T2053 ; site T2127, T2127b, T2139, T2139b, T2150b.

- **E3H-14** La page Logement a deux onglets **Actifs / Passés** (liens `?period=active|past`). Actifs : annonce ouverte dont le tournoi n'est pas fini ; Passés : annonce clôturée ou tournoi fini (toutes dates par défaut). API : `GET /listings?period=active|past&today=` (absent = pas de filtre, comportement inchangé ; `today` par défaut = aujourd'hui) ; SQL : `search_listings(..., p_period, p_today)` (migration 0031). Page Covoiturage inchangée.
  Tests : API T2130–T2131 ; site T2132–T2136 ; manuel : créer/clôturer une annonce de logement et la voir passer d'Actifs à Passés.

- **E3H-15** Accueil : la carte **Logement** a trois lignes comme Covoiturage : Total, En cours (lien vers /logement), Passés. En cours = annonce ouverte dont le tournoi n'est pas fini ; Passés = annonce clôturée ou tournoi fini (mêmes règles que les onglets Actifs / Passés). `GET /stats` : `housing: { total, ongoing, past } | null` ; SQL `public_listing_totals` (migration 0032, colonnes `housing_ongoing`, `housing_past`).
  Tests : API T312, T314 ; site T2140.

