# Étape 2d — Profil en 3 colonnes : site, fédération (FIDE/FFE), ChessBar

## Objectif
Sur « Mon profil », trois blocs séparés : à gauche le **compte du site** (prénom, nom, pseudo, ville, apparence, suppression), au milieu le **compte officiel d'échecs** (FIDE, sinon FFE) avec récupération des infos et **indication de la source**, à droite le **compte ChessBar**. Sur téléphone, les blocs s'empilent.

## Exigences
- **E2D-01** Nom et prénom sont deux champs distincts (`last_name`, `first_name`, 1 à 60 caractères, effaçables).
- **E2D-02** Numéro FIDE : 1 à 10 chiffres. Licence FFE : 4 à 12 lettres/chiffres, mise en majuscules.
- **E2D-03** `POST /me/federation/refresh` : si un numéro FIDE est renseigné, l'API lit la fiche publique `https://ratings.fide.com/profile/<numéro>` (adresse construite uniquement à partir de chiffres, pas de redirection suivie, 5 s max, 2 Mo max), enregistre nom, fédération, titre, année de naissance, classements Classique/Rapide/Blitz **avec la source, l'adresse source et la date**.
- **E2D-04** FIDE prioritaire si les deux numéros existent. Licence FFE seule : l'enregistrement fonctionne, la récupération automatique renvoie `501 FFE_NOT_AVAILABLE` (aucune donnée inventée) ; le site l'explique.
- **E2D-05** Les données de fédération ne sont jamais modifiables par l'utilisateur (colonne sans droit d'écriture ; écriture via la fonction SQL `set_my_federation_data` qui vérifie `auth.uid()` et le compte actif). En cas d'échec, les anciennes données sont conservées.
- **E2D-06** Une fiche illisible ou ne mentionnant pas le numéro demandé n'est jamais enregistrée (`FIDE_UNREADABLE`).
- **E2D-07** Anti-abus : pas de nouvelle récupération pour le même numéro avant 60 s (`429 TOO_SOON`).
- **E2D-08** ChessBar : pseudo déclaré (2 à 40 caractères : lettres, chiffres, `_ . -`), non vérifié — l'application n'offre pas d'accès public aux comptes. Lien vers Google Play (`rel=noopener noreferrer`). Aucun mot de passe n'est demandé ni stocké.
- **E2D-09** Données lisibles uniquement par leur propriétaire (RLS) ; jamais de e-mail dans les réponses.

## Limites connues
- La lecture FIDE s'appuie sur la mise en page de la page publique, qui peut changer : dans ce cas l'API répond `FIDE_UNREADABLE` plutôt que d'enregistrer des données douteuses.
- FFE : récupération automatique à faire quand une page ou un export public stable sera identifié.
