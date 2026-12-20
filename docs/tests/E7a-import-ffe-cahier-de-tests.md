# Cahier de tests — Étape 7a (import FFE)

| Test | Exigence | Cas | Attendu |
|---|---|---|---|
| T900–T906 | 01 | Lecture des lignes de liste ; années déduites (début janvier vu en décembre → année suivante ; date proche passée) ; mois abrégés avec/sans accent | OK |
| T907–T910 | 02 | Pager : pages visibles, pas de page suivante, champs cachés ASP.NET extraits | OK |
| T911–T918 | 03 | Fiche : dates, lieu, rondes, cadence, tarifs, annonce nettoyée ; fiche sans annonce ; page vide → null | OK |
| T919–T922 | 04 | Correspondance Level → cadence | OK |
| T923–T930 | 02,06 | Client : suit les pages, s'arrête, plafond de pages et d'appels, erreurs réseau → `FFE_UNAVAILABLE`, page illisible → `FFE_UNREADABLE` | OK |
| T931–T940 | 05,07,09 | Service d'import : transforme en lignes d'événement, lots, idempotence, erreurs | OK |
| T941–T946 | 07 | Contrôleur : 401, 403 non-admin, 400 corps invalide, 200 comptes | OK |
| T950–T960 (SQL) | 05,08,09 | Unicité, `import_events` admin, refus non-admin, refus mauvais secret, secret valide, refus de `source` autre que `ffe`, mise à jour sans doublon | OK |
| T970–T973 | 08 | Handler `scheduled` : numéro de pas selon l'heure, sans secret → ne fait rien et journalise, erreurs sans exception | OK |
| T980–T986 | 10 | Composant FfeImport : bouton, ordre des appels, résumé, progression, erreurs lisibles, plafond de lots | OK |
| T224–T226 (site) | 05 | Fiche tournoi : détails importés, lien « Fiche FFE », aucune ligne vide pour un tournoi saisi à la main | OK |
| T949–T951b | 09 | Dépôt Supabase d'import : arguments des fonctions SQL, 42501 → 403, autre erreur → 502 | OK |
| T961–T966 (SQL) | 12 | `import_status` : refus non-admin, mode manuel + nom, mode auto, compteurs valides/passés, journal fermé | OK |
| T952–T956b | 12 | `GET /admin/import/status` (401/403/200) et dépôt Supabase | OK |
| T990–T998 | 11,12 | Onglets admin, encart d'état (date Paris, manuel/auto, compteurs, jamais importé, chargement/erreur), rafraîchissement T987 | OK |
| M40 | 05,07 | **Manuel** : cliquer sur le bouton admin ; les tournois apparaissent sur /tournois | à faire |
| M41 | 08 | **Manuel** : vérifier dimanche la tâche planifiée dans Cloudflare | à faire |

Exécution locale : API 248 tests, site 194 tests, `svelte-check` 0 erreur ; SQL T950–T960 OK sur le projet Supabase (annulés à la fin). Pagination vérifiée en direct depuis votre Chrome : niveau rapide = 10 pages, 369 annonces, sans doublon.
