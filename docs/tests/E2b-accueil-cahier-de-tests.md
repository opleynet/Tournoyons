# Cahier de tests — Étape 2b (ajout) : accueil et statistiques
**A** = API (vitest) · **C** = composant (vitest) · **I** = base Supabase · **N** = navigateur

## API
| ID | Exigence | Scénario | Résultat attendu | Type |
|---|---|---|---|---|
| T300 | ST01 | GET /stats sans jeton | 200, `sports`, `totals`, `generatedAt` | A |
| T301 | ST02 | Aucun événement | trois sports présents dans l'ordre, tournois à 0 | A |
| T302 | ST03 | Événements publiés à venir | comptés par sport | A |
| T303 | ST03 | Événement `pending` ou `rejected` | non compté | A |
| T304 | ST03 | Événement terminé (end_date passée) | non compté | A |
| T305 | ST03 | Événement finissant aujourd'hui | compté | A |
| T306 | ST03 | Appelant connecté avec un événement en attente | non compté | A |
| T307 | ST04 | Autres modules | `carpools`, `housing`, `forum`, `market` à `null` | A |
| T308 | ST05 | Totaux | somme des tournois, modules absents à `null` | A |
| T309 | ST06 | En-têtes | `Cache-Control: public, max-age=60` | A |
| T310 | ST06 | Contenu | aucun e-mail, identifiant d'utilisateur ni champ personnel | A |
| T311 | ST07 | Dépôt en erreur | 500 `INTERNAL_ERROR`, sans détail | A |

## Base de données
| ID | Exigence | Scénario | Résultat attendu | Type |
|---|---|---|---|---|
| T312 | §4 | Appel par `anon` | compte seulement publiés non terminés | I |
| T313 | §4 | Appel par un connecté ayant un événement `pending` | non compté | I |
| T314 | §4 | Contrôle de sécurité Supabase | aucun nouvel avertissement | I |

## Site
| ID | Exigence | Scénario | Résultat attendu | Type |
|---|---|---|---|---|
| T320 | AC01 | Données de trois sports | trois cartes, titre de sport, cinq lignes chacune | C |
| T321 | AC02 | Compteur `null` | « Bientôt » | C |
| T322 | AC02 | Nombre 1240 | `1 240` | C |
| T323 | AC03 | Carte échecs | compteur de tournois = lien vers `/tournois` | C |
| T324 | AC03 | Autres sports | pas de lien | C |
| T325 | AC04 | Total général | « N tournois à venir » (singulier si 1) | C |
| T326 | AC05 | Erreur de l'API | message et bouton Réessayer | C |
| T327 | AC01 | Nom de sport hostile | affiché comme texte | C |
| T328 | AC06/07 | Page `/` dans Chrome, deux thèmes, 1280 et 390 px | pas de défilement horizontal, cibles ≥ 44 px | N |
| T329 | AC06 | Logo et Accueil | mènent à `/` | N |

## Résultats d'exécution
- **API** : 97 tests au vert (85 + T300 à T311), `tsc` sans erreur.
- **Base** : migration 0006 appliquée sur Supabase. T312 et T313 rejoués dans une transaction annulée : `chess=2, table_tennis=1` (événement futur et événement finissant aujourd'hui comptés ; en attente, refusé et passé exclus, y compris pour le propriétaire connecté). T314 : aucun nouvel avertissement de sécurité.
- **Site** : 103 tests au vert, `svelte-check` sans erreur.
- **Navigateur** (`apps/web/e2e/accueil.py`) : T323, T328 (pas de défilement horizontal, deux thèmes, 1280 et 390 px, aucune cible tactile < 44 px sur téléphone) et T329 conformes. Les liens de navigation du haut, sur ordinateur, font 30 px de haut (pointeur souris, non bloquant).
