# E8 — Cahier de tests : menu Historique

Spécification : `docs/specs/E8-historique-spec.md`. Tests écrits avant le code.

## Base (Supabase) — `supabase/tests/E8_history.sql`, T1800–T1808
Annonces (les miennes), trajets passés (tournoi terminé, rôle auteur / passager accepté), candidatures et réponses de l'appelant seulement, un autre membre ne voit rien, anonyme refusé.

## API — `apps/api/tests/history.test.ts`, T1810–T1820
Accès (401 / 403 / 404 rubrique), annonces triées, aucune donnée personnelle, tournoi non publié exclu, candidatures, réponses tronquées à 300, trajets passés + rôle, tournoi finissant aujourd'hui non « passé », pagination 20, page invalide 400, l'admin ne voit que son historique.

## Site — `apps/web/tests/history.test.ts`, T1900–T1926
Rubriques et adresses, titres, statuts, onglets, chargement / erreur / vide, ligne d'annonce, candidature, réponse affichée en texte (jamais en HTML), rôle, total et pagination.

## Manuels (site déployé)
- **M80** Connecté : « Historique » dans le menu du haut et dans la barre mobile (à la place de « Forum »). Déconnecté : l'entrée n'apparaît pas ; ouvrir `/historique` renvoie à la connexion puis revient sur la page.
- **M81** Mes annonces : mes covoiturages et hébergements, le plus récent d'abord ; « Voir l'annonce » ouvre l'annonce.
- **M82** Avec le second compte : candidater, puis vérifier « Mes candidatures » (En attente → Acceptée / Refusée après décision de l'auteur) et « Mes réponses ».
- **M83** Mes trajets passés : n'affiche que des tournois terminés ; vide tant qu'il n'y en a pas.
- **M84** Plus de 20 éléments : pagination numérotée.
