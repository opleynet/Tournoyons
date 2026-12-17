# Cahier de spécifications — Étape 2b (ajout) : page d'accueil et statistiques
Version 1.0

## 1. Objectif
Le site s'ouvre sur une **page d'accueil** (`/`) qui présente, **par catégorie de sport**, le nombre de tournois, de covoiturages, de logements, de sujets de forum et d'annonces du marché.

## 2. Périmètre
Seuls les **tournois** existent aujourd'hui. Covoiturage et logement arrivent en E3, forum en E4, marché en E5. Leur compteur vaut `null` (« bientôt ») tant que le module n'existe pas : afficher 0 laisserait croire qu'il est vide. Quand un module sera livré, son compteur deviendra un nombre sans changer le format.

## 3. API : `GET /stats` (public)
- **E2B-ST01** Sans authentification. Réponse 200 :
  `{ "sports": [ { "sport", "tournaments", "carpools", "housing", "forum", "market" } ], "totals": { "tournaments", "carpools", "housing", "forum", "market" }, "generatedAt" }`
- **E2B-ST02** Tous les sports connus (`chess`, `table_tennis`, `badminton`) sont **toujours** présents, dans cet ordre, avec 0 tournoi s'il n'y en a pas.
- **E2B-ST03** Un tournoi est compté s'il est **publié** et **pas encore terminé** (`end_date` ≥ aujourd'hui, date UTC). Les tournois en attente, refusés ou passés sont exclus, **y compris les propres tournois en attente de l'appelant**.
- **E2B-ST04** Compteurs des modules inexistants : `null`. Dans `totals`, un total vaut `null` si le module n'existe pas.
- **E2B-ST05** `totals.tournaments` = somme des sports.
- **E2B-ST06** Aucune donnée personnelle. Réponse mise en cache 60 secondes (`Cache-Control: public, max-age=60`).
- **E2B-ST07** Erreur de base de données : 500 générique, sans détail.

## 4. Base de données
Migration `0006_event_counts.sql` : fonction `public.published_event_counts(p_today date)` en `security invoker` (la RLS s'applique), qui renvoie `(sport, total)` pour les événements publiés non terminés. Exécutable par `anon` et `authenticated`. Aucune fonction `security definer` ajoutée.

## 5. Site : page d'accueil `/`
- **E2B-AC01** `/` affiche un bandeau (titre, phrase d'accroche, bouton « Chercher un tournoi ») puis une grille de **cartes, une par sport**. Chaque carte donne : nom du sport, puis cinq lignes (Tournois, Covoiturage, Logement, Forum, Marché) avec leur compteur.
- **E2B-AC02** Un compteur `null` affiche « Bientôt ». Un nombre s'affiche avec une séparation des milliers (`1 240`) et un pluriel correct dans le libellé accessible.
- **E2B-AC03** Le compteur de tournois des échecs est un lien vers `/tournois`. Les autres sports n'ont pas encore de lien (le site ne filtre pas encore par sport).
- **E2B-AC04** Une ligne de total général (tournois à venir) figure sous le bandeau.
- **E2B-AC05** Erreur de l'API : message et bouton « Réessayer », la page reste utilisable.
- **E2B-AC06** Le logo et un lien « Accueil » mènent à `/`. La barre du bas du téléphone gagne l'entrée Accueil.
- **E2B-AC07** Même mise en page dans les deux thèmes, aucun défilement horizontal à 390 px, cibles ≥ 44 px, rendu côté serveur (référencement).

## 6. Critères d'acceptation
Tests T300 à T329 au vert, typecheck sans erreur, migration appliquée et testée sur Supabase, contrôle visuel des deux thèmes aux deux formats.
