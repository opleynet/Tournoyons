# E3c — Frais partagés, candidatures, places en avatars, avatar de profil

## Frais
- **E3C-01** Le conducteur indique un **coût au km** (défaut 0,15 €, 0 = gratuit, max 1 €). La **distance routière** de chaque tronçon (départ → étapes → ville du tournoi) est calculée par le serveur (service de routage OSRM) à la création et à chaque changement d'étapes ; elle est mémorisée (`legs_km`, km entiers). Si une ville est introuvable ou si le routage est indisponible : pas de calcul, « Frais à discuter ».
- **E3C-02** Coût d'un tronçon = km × coût/km. Un tronçon est **partagé à parts égales** entre toutes les personnes à bord (conducteur compris). 
- **E3C-03** Frais affichés avant toute candidature (« voiture pleine ») : pour un point de départ ou d'étape *b*, somme des tronçons de *b* à l'arrivée, chacun divisé par (1 + nombre de places). C'est le montant de la liste (« à partir de »).
- **E3C-04** Frais d'un passager accepté : même somme, mais chaque tronçon est divisé par les personnes **réellement à bord** (conducteur + passagers acceptés montés au plus tard sur ce tronçon). Recalculés à chaque validation.
- **E3C-05** Montants arrondis au **10 centimes** le plus proche.

## Candidatures
- **E3C-06** Un membre (pas l'auteur) peut **proposer sa candidature** à un covoiturage actif en indiquant sa **ville de montée** (toutes les villes de France) et **après quel point du trajet** elle s'insère (départ ou une étape), avec un message facultatif (≤ 300). Une seule candidature en cours ou acceptée par personne et par annonce ; il peut la retirer tant qu'elle est en attente.
- **E3C-07** Seul l'**auteur** voit et traite les candidatures en attente (avec l'auteur de la candidature) : **Valider** ou **Refuser**.
- **E3C-08** **Valider** : refusé s'il n'y a plus de place (409) ou si l'ajout dépasse 5 étapes (409 ; sauf si la ville est déjà une étape). Sinon, la ville est **ajoutée comme étape** (à la position demandée, sauf si déjà présente), les km sont recalculés, la candidature passe à « acceptée », les frais de chacun sont recalculés. Le tout est atomique en base.
- **E3C-09** Les candidatures refusées ou retirées ne sont plus visibles que de leur auteur.

## Places en avatars
- **E3C-10** Dans l'annonce de covoiturage, une rangée de **places** : un avatar par passager accepté (nom au survol ; sa ville de montée et ses frais), puis une pastille **« + »** par place libre sur laquelle un autre membre appuie pour **proposer sa candidature**. Pour l'auteur les places libres sont de simples emplacements vides. L'avatar du conducteur est affiché à côté de son nom.
- **E3C-11** Sans photo : pastille aux **initiales** (couleur déduite du nom).

## Avatar de profil
- **E3C-12** Sur le profil : choisir une photo (JPEG, PNG ou WebP), recadrée en carré **256 px** et compressée côté navigateur (≤ 300 Ko), envoyée dans le stockage Supabase (`avatars/<id membre>/<fichier>`) ; bouton « Retirer ». Seuls les membres connectés voient l'avatar (le lien n'est exposé que par l'API aux membres connectés).
- **E3C-13** `avatar_url` n'accepte qu'une adresse du stockage `avatars` du projet, dans le dossier du membre : vérifié par l'API et par une contrainte en base.

## API
`POST /listings/:id/requests {city, after, message?}` · `DELETE /requests/:id` (retrait) · `POST /requests/:id/accept` · `POST /requests/:id/decline` · `GET /listings/:id` renvoie en plus `route`, `fares`, `passengers`, `requests`, `members` · `PATCH /me {avatar_url}`.

## Hors périmètre
Aperçu des frais avant validation, paiement en ligne, notifications (E6), candidature d'un passager pour descendre ailleurs qu'à l'arrivée.

## Statistiques de l'accueil (ajout)
- **E3C-14** La colonne « Covoiturage » affiche : **Total**, **En cours** (annonce active, tournoi pas encore terminé ; un tournoi qui finit aujourd'hui compte comme en cours) et **Passés** (tournoi terminé, annonces clôturées comprises). Tournois publiés seulement. « En cours » renvoie vers `/covoiturage`. Compteur indisponible → « Bientôt ». API : `carpools: { total, ongoing, past } | null`. Base : migration `0021`. Tests : T312, T314 (API), T327b, T327c (site).

## Fiche de la voiture (ajout)
- **E3C-15** Pour un covoiturage **proposé**, le conducteur peut indiquer : la **voiture** (marque et modèle, texte libre facultatif, 60 caractères), la **motorisation** (thermique par défaut, hybride, électrique) et **fumeur accepté** (non par défaut). Jamais pour une demande de place ni un hébergement (refusé par l'API et par une contrainte en base). La fiche de l'annonce affiche « Voiture » (modèle · motorisation) et « Fumeur » (Fumeur accepté / Non-fumeur) ; les annonces anciennes, sans ces champs, n'affichent rien. Le modèle est un texte (balises retirées, jamais interprété). Base : migration `0022`. Tests : T1830–T1835 (API), T1840–T1841 (base), T1430–T1434 (formulaire), T1770–T1773 (fiche).
