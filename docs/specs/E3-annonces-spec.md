# E3 — Covoiturages et hébergements sur la fiche tournoi

## Objectif
Sur la fiche d'un tournoi, deux colonnes à droite : **Covoiturages** (1re) et **Hébergements** (2e). En haut de chaque colonne un bouton **Proposer un covoiturage** / **Proposer un hébergement** ; dessous, la liste des annonces, chacune consultable (détail + réponses).

## Annonces
- **E3-01** Une annonce est rattachée à un tournoi **publié**. Type `carpool` ou `housing`. Mode `offer` (je propose) ou `request` (je cherche) ; l'hébergement n'est qu'en `offer`.
- **E3-02** Champs : ville ou quartier (1–100), date de début (`date_from`), date de fin (`date_to`, obligatoire et ≥ début pour un hébergement ; absente pour un covoiturage), heure de départ facultative (`HH:MM`, covoiturage), nombre de places ou de couchages (1–8 pour un covoiturage, 1–20 pour un hébergement), participation en centimes (`price_cents`, 0 = gratuit, absent = à discuter, ≤ 100 000), description facultative (≤ 1000, balises retirées).
- **E3-03** Les dates doivent tomber à ± 7 jours des dates du tournoi.
- **E3-04** Le nom d'auteur affiché est un instantané (nom affiché ou pseudo) pris à la création : aucun autre champ du profil n'est exposé. Aucun e-mail ni téléphone n'est stocké ; les échanges passent par les réponses.
- **E3-05** Statuts : `active` ou `closed` (l'auteur ferme ou rouvre son annonce). Une annonce fermée reste visible, marquée « Clôturée », et n'accepte plus de réponses.

## Réponses
- **E3-06** Tout membre actif peut répondre à une annonce active (1–1000 caractères, balises retirées). Les réponses sont visibles de tous les membres connectés : le formulaire rappelle de ne pas y mettre de coordonnées sensibles.

## Accès
- **E3-07** Lecture et écriture réservées aux **membres connectés et actifs** (décision utilisateur). Anonyme : 401 ; compte suspendu : 403 ; le site invite à se connecter.
- **E3-08** Suppression d'une annonce : son auteur ou un admin. Suppression d'une réponse : son auteur, l'auteur de l'annonce ou un admin. Les réponses disparaissent avec l'annonce.
- **E3-09** Compte supprimé → ses annonces et réponses disparaissent (cascade).

## API
`GET /events/:id/listings?kind=` · `POST /events/:id/listings` · `GET /listings/:id` (avec réponses) · `PATCH /listings/:id {status}` · `DELETE /listings/:id` · `POST /listings/:id/replies` · `DELETE /replies/:id`.

## Site
- **E3-10** Fiche tournoi : deux colonnes à droite sur grand écran (infos du tournoi à gauche) ; empilées sur téléphone. Compteur dans l'en-tête de colonne ; liste vide → message.
- **E3-11** « Proposer … » ouvre un formulaire (page `/tournois/:id/covoiturage/nouveau` et `/hebergement/nouveau`) ; non connecté → redirection vers la connexion avec retour.
- **E3-12** Chaque annonce a un lien « Voir le covoiturage » / « Voir l'hébergement » vers `/annonces/:id` : détail, réponses, formulaire de réponse, boutons Clôturer/Supprimer pour l'auteur.

## Hors périmètre
Notifications (E6), limitation de débit (E2c), signalement/modération avancée, annonces hors tournoi.

## Accueil
- **E3-13** Les colonnes « Covoiturage » et « Logement » de la communauté en chiffres comptent les annonces **actives** de tournois publiés (clôturées exclues), via `public_listing_totals()` (deux nombres publics). Forum et marché restent « Bientôt » jusqu'à leur livraison. Réponse de `/stats` mise en cache 15 s.

## Pages Covoiturage et Logement (menu)
- **E3-14** `/covoiturage` et `/logement` listent les annonces de **tous** les tournois, la **date la plus proche d'abord** (tri `date_from` croissant), avec le tournoi (lien vers sa fiche). Onglets Covoiturages / Hébergements. Réservé aux membres connectés (sinon invitation à se connecter).
- **E3-15** Recherche par **région**, **département**, **tournoi** (nom ou ville, texte libre) et **à partir du** (par défaut aujourd'hui ; champ vidé = toutes les dates). Le département se filtre selon la région ; choisir un département remplit la région. Pagination par numéros. Les critères sont dans l'adresse (partageable).
- **E3-16** API : `GET /listings?kind=&region=&department=&q=&event=&from=&page=&pageSize=` → `{items (avec le tournoi), page, pageSize, total}` ; implémentée par la fonction SQL `search_listings` (security invoker, RLS).
- **E3-17** Menu : « Covoiturage » et « Logement » deviennent des liens ; sur téléphone, l'entrée « Annonces » mène à `/covoiturage` (onglet pour passer aux hébergements).

## Villes et étapes du covoiturage
- **E3-18** Le champ « Ville de départ » (covoiturage) et « Ville ou quartier » (hébergement) propose **toutes les communes de France** (même service que le profil) ; le texte libre reste possible.
- **E3-19** Un covoiturage peut avoir de **0 à 5 étapes** (villes intermédiaires, dans l'ordre du trajet). Bouton **« Ajouter une étape »** (chaque étape : recherche de ville + bouton « Retirer ») ; une étape vide est ignorée. Pas d'étapes pour un hébergement.
- **E3-20** Le trajet « Départ → Étape 1 → Étape 2 » s'affiche dans les listes (fiche tournoi, pages Covoiturage) et en détail. API/base : `stops text[]` (≤ 5, 1 à 100 caractères chacune, covoiturage seulement).
