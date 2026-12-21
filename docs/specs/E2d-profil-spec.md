# Étape 2d — Profil en 3 colonnes : site, fédération (FIDE/FFE), ChessBar

## Objectif
Sur « Mon profil », trois blocs séparés : à gauche le **compte du site** (prénom, nom, pseudo, ville, apparence, suppression), au milieu le **compte officiel d'échecs** (FIDE et/ou FFE) avec récupération des infos et **indication de la source**, à droite le **compte ChessBar**. Sur téléphone, les blocs s'empilent.

## Exigences
- **E2D-01** Nom et prénom sont deux champs distincts (`last_name`, `first_name`, 1 à 60 caractères, effaçables).
- **E2D-02** Numéro FIDE : 1 à 10 chiffres. Licence FFE : 4 à 12 lettres/chiffres, mise en majuscules.
- **E2D-03** `POST /me/federation/refresh` : si un numéro FIDE est renseigné, l'API lit la fiche publique `https://ratings.fide.com/profile/<numéro>` (adresse construite uniquement à partir de chiffres, pas de redirection suivie, 5 s max, 2 Mo max), enregistre nom, fédération, titre, année de naissance, classements Classique/Rapide/Blitz **avec la source, l'adresse source et la date**.
- **E2D-04** Licence FFE : le site interroge la FFE (recherche par licence puis fiche du joueur : club, catégorie, classements Classique/Rapide/Blitz avec leur lettre F/E/N). Si la fiche FFE renvoie un numéro FIDE, la fiche FIDE est récupérée aussi (classements, titre) et le numéro FIDE est enregistré dans le profil. Sans fiche FIDE liée, seules les données FFE sont affichées, avec l'explication. Un numéro FIDE saisi directement est utilisé tel quel. Chaque fiche affiche sa propre source, son lien et la date. Si une source échoue mais l'autre répond, la réponse contient un avertissement (`FIDE_*` / `FFE_*`) ; si toutes échouent, erreur et anciennes données conservées. Même numéros : une récupération par minute (`429 TOO_SOON`). Nouveau format `federation_data` : `{fetched_at, key, fide, ffe, warnings}`.
- **E2D-05** Les données de fédération ne sont jamais modifiables par l'utilisateur (colonne sans droit d'écriture ; écriture via la fonction SQL `set_my_federation_data` qui vérifie `auth.uid()` et le compte actif). En cas d'échec, les anciennes données sont conservées.
- **E2D-06** Une fiche illisible ou ne mentionnant pas le numéro demandé n'est jamais enregistrée (`FIDE_UNREADABLE`).
- **E2D-07** Anti-abus : pas de nouvelle récupération pour le même numéro avant 60 s (`429 TOO_SOON`).
- **E2D-08** ChessBar : pseudo déclaré (2 à 40 caractères : lettres, chiffres, `_ . -`), non vérifié — l'application n'offre pas d'accès public aux comptes. Lien vers Google Play (`rel=noopener noreferrer`). Aucun mot de passe n'est demandé ni stocké.
- **E2D-09** Données lisibles uniquement par leur propriétaire (RLS) ; jamais de e-mail dans les réponses.

## Limites connues
- La lecture FIDE s'appuie sur la mise en page de la page publique, qui peut changer : dans ce cas l'API répond `FIDE_UNREADABLE` plutôt que d'enregistrer des données douteuses.
- La lecture FFE/FIDE repose sur les pages publiques actuelles ; si leur structure change, l'erreur `*_UNREADABLE` s'affiche sans inventer de donnée. Conditions d'usage/robots de la FFE non vérifiés.

## Ajout — Recherche de communes de France (champ « Ville »)
- **E2D-10** `GET /cities?q=` (public, sans donnée personnelle) interroge l'API Découpage administratif `geo.api.gouv.fr` (service public) : nom (préfixe ou approchant, tri par population) ou code postal (5 chiffres). 8 résultats au plus. Adresse fixe, requête encodée, pas de redirection, 4 s max. Réponse mise en cache 1 h.
- **E2D-11** La requête fait 2 à 60 caractères ; moins de 2 : liste vide sans appel externe ; plus de 60 : 400. Panne du service : 502 `CITIES_UNAVAILABLE`, réponse inattendue : rien d'inventé.
- **E2D-12** Le champ « Ville » du profil propose les communes pendant la saisie (délai 250 ms, clavier et souris, accessibilité `combobox`). La valeur enregistrée est le libellé « Nom (n° de département) », ex. « Lyon (69) », qui distingue les homonymes. Le texte libre reste possible (ville hors de France, service indisponible).
- Prévu plus tard (E2c) : enregistrer aussi les coordonnées de la commune pour la recherche par rayon.

## Ajout E2d2 : coordonnées de contact et colonnes « sport » affichées
- **E2D-13** Le profil a un téléphone (`^\+?[0-9][0-9 .()-]{4,19}$`) et un e-mail de contact (≤ 120, minuscules), tous deux facultatifs et effaçables. Distinct de l'e-mail de connexion, jamais renvoyé dans les listes. Colonnes `profiles.phone`, `contact_email` (migration 0027), lisibles du seul propriétaire (RLS).
- **E2D-14** Partage après validation : la fonction SQL `member_contacts(listing, ids)` (SECURITY DEFINER) ne renvoie que (a) à l'auteur d'une annonce, les coordonnées de ses passagers/invités dont la candidature est acceptée ; (b) à un passager/invité accepté, celles de l'auteur. Aucun autre cas (en attente, refusé, retiré, tiers, anonyme). L'API ajoute `contacts: {id: {phone, email}}` à la fiche d'annonce ; la fiche affiche une section « Coordonnées » (liens tel: et mailto:).
- **E2D-15** (remplace la version précédente) Les colonnes 2 et 3 du profil deviennent des **onglets de sport** : Échecs et Poker. Chaque onglet a une case « Afficher … sur le site » (`profiles.sports`, défaut `{chess}`, 1 à 2 sports, migration 0028). On ne peut pas décocher le dernier sport. L'onglet Échecs affiche 2 colonnes (compte officiel FIDE/FFE, ChessBar) ; l'onglet Poker, 2 colonnes « bientôt disponible ». Un onglet non coché reste consultable, avec une note.
- **E2D-16** Liste « Sport » dans l'en-tête, à côté du profil : propose seulement les sports cochés. Le choix est un cookie d'affichage `sport` (lu par le serveur) ; si le sport courant n'est plus coché, le premier sport coché est choisi. Il filtre les **tournois** (`GET /events/search?sport=`, déjà existant) et les **covoiturages/hébergements** (`GET /listings?sport=`, sport du tournoi, échecs par défaut, fonction SQL `search_listings(..., p_sport)`). Le poker est un sport d'événement valide (contrainte `events_sport_check`) ; la création de tournoi reste « Échecs » pour l'instant. L'accueil (statistiques) reste global.
- Les colonnes `show_federation` / `show_chessbar` (version précédente) ne sont plus utilisées ; elles seront supprimées dans une migration ultérieure.

Tests : API T2060–T2066, T2080–T2081 ; SQL T2300–T2308 (`supabase/tests/E3h_contacts.sql`), T2310–T2315 (`supabase/tests/E2d_sports.sql`) ; site T2070–T2076, T2090–T2102 ; manuel M98–M102 (téléphone/e-mail ; coordonnées visibles seulement après validation avec un 2e compte ; onglets Échecs/Poker et cases conservées après rechargement ; liste Sport dans l'en-tête : Poker → aucun tournoi ni annonce, Échecs → les tournois habituels).
