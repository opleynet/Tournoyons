# E7b — Recherche de tournois par zone, pagination numérotée, valeurs par défaut

## Objectif
Sur la page **Tournois** : afficher les **prochains tournois d'abord**, naviguer par **numéros de pages**, filtrer par **pays → région → département**, avec une zone **présélectionnée** d'après le profil, et une recherche **lancée d'office** avec ces valeurs.

## Règles
- **E7B-01** Tri : par date de début croissante. Sans `from` ni `to` dans l’adresse, la recherche porte sur le **mois en cours** (du 1er au dernier jour, heure de Paris), champs Du/Au préremplis. `from=` explicitement vide = toutes les dates.
- **E7B-02** Pagination : numéros de pages cliquables, page courante marquée (`aria-current="page"`), première et dernière toujours présentes, voisines de la page courante, « … » au-delà ; un trou d'une seule page est comblé. Plus de « Page précédente / suivante ». Cibles ≥ 44 px. Rien si une seule page.
- **E7B-03** Filtres France : **Région** et **Département** n'apparaissent que si Pays = France. Choisir une région ne propose que ses départements ; changer de région efface un département incompatible ; choisir un département remplit sa région. Quitter la France efface région et département.
- **E7B-04** API : `GET /geo/france` (régions INSEE et départements, cache 24 h) ; `GET /events/search` accepte `region` (2 chiffres) et `department` (01…95, 2A, 2B, 971…).
- **E7B-05** Les tournois importés de la FFE portent `department` et `region` (déduits du département de la liste FFE, jamais saisis par l'utilisateur). Un import « liste seule » ultérieur conserve les valeurs déjà connues.
- **E7B-06** Zone par défaut, par ordre : (1) département entre parenthèses de la **ville du profil** (« Lyon (69) ») ; (2) sinon **département du club FFE** du joueur ; (3) sinon aucune zone (France entière, seulement `from` = aujourd'hui).
- **E7B-07** Le département du club vient de l'annuaire des clubs FFE (`ListeClubs.aspx?Action=CLUB`) : nom **exact** (sans casse ni accents) ; même nom dans deux départements → ambigu → pas de localisation. Échec de l'annuaire → la fiche FFE est quand même enregistrée.
- **E7B-08** La zone par défaut ne s'applique que si l'adresse `/tournois` n'a **aucun critère** ; elle est appliquée sans ajouter d'entrée dans l'historique du navigateur. Visiteur non connecté : seulement la date du jour.
- **E7B-09** Liste des régions indisponible → la recherche reste possible (pays seulement).

## Hors périmètre
Recherche par rayon (E2c), pays hors France (région/département).
