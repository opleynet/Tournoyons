# Cahier de tests — Étape 2d (profil 3 colonnes)

| N° | Exigence | Test | Résultat attendu | Auto |
|---|---|---|---|---|
| T500–T503 | 03,06 | Lecture fiche FIDE (page récente, ancienne, autre numéro, page vide) | données extraites ou `null` | O |
| T510–T517 | 03,06 | Client FIDE : URL fixe, numéro invalide, 404, injoignable, 5xx, illisible, taille, redirection | erreurs `INVALID_FIDE_ID`, `FIDE_NOT_FOUND`, `FIDE_UNAVAILABLE`, `FIDE_UNREADABLE` | O |
| T520–T526 | 01,02,08,05 | PATCH /me : nom/prénom, FIDE, FFE, ChessBar, effacement, `federation_data` ignoré, suspendu | validations et 403 | O |
| T530–T539 | 03,04,05,07,09 | POST /me/federation/refresh : 401, succès + source, FIDE prioritaire, FFE 501, aucun numéro, échec conserve l'ancien, 429, numéro changé, suspendu, isolation | codes attendus | O |
| T600–T606 | 05,09 | Base (SQL, annulé) : colonnes, contraintes, `federation_data` non modifiable en direct, fonction dédiée, isolation, anonyme refusé | tous OK | O (SQL) |
| T240,T247 | 01 | ProfileForm : Prénom/Nom, champs vidés → null | OK | O |
| T540–T554 | 02,03,04,05 | FederationCard : fiches FIDE/FFE avec source+lien+date, licence FFE → FIDE retrouvée et numéro rempli, FFE seule, avertissements, validations, erreurs lisibles, effacement, suspendu | OK | O |
| T800–T816, T504, T518, T530–T543 (API) | 03,04 | Parseurs FFE (liste, fiche), FIDE (zéros initiaux), refreshFederation deux sources, avertissements, limite 1/min | OK | O |
| T560–T565 | 08 | ChessBarCard : « déclaré par vous », lien Google Play, enregistrement, null, validation, suspendu | OK | O |
| T560 (api) | 03 | Client : `refreshFederation` | POST /me/federation/refresh | O |
| M30 | 03 | **Manuel** : saisir votre vrai numéro FIDE sur le site déployé, cliquer, vérifier nom/classements/source | données exactes | N |
| M31 | 04 | **Manuel** : saisir uniquement votre licence FFE (J03290) | fiche FFE + fiche FIDE (623750) + numéro FIDE rempli | N |
| M32 | 08 | **Manuel** : enregistrer un pseudo ChessBar | « enregistré » | N |
| M33 | — | **Manuel** : profil à 3 colonnes sur ordinateur, empilé sur téléphone | OK | N |

Exécution locale : API 178 tests, site 171 tests, `svelte-check` 0 erreur ; Chrome (API simulée) : 3 colonnes à 1280 px, empilement à 390 px, aucune cible tactile < 44 px sur téléphone, aucun débordement horizontal. Le test M30 reste à faire sur le site réel : la page FIDE n'est pas accessible depuis mon environnement.
| T527 | 01 | PATCH /me avec `city: null` (formulaire complet) | 200, tout est enregistré (régression : tout échouait en 400) | O |

## Ajout — recherche de communes
| N° | Exigence | Test | Résultat attendu | Auto |
|---|---|---|---|---|
| T700–T708 | 10,11 | API `/cities` : libellés, < 2 car., > 60 car., URL fixe et encodée, code postal, panne, réponse inattendue, cache, sans département | OK | O |
| T710–T718 | 12 | CityInput : valeur initiale, propositions, 1 caractère, clic, clavier, texte libre, panne, réponse tardive, désactivé | OK | O |
| T719, T248 | 12 | Client `searchCities` ; ProfileForm enregistre « Lyon (69) » | OK | O |
| M34 | 10 | **Manuel** : taper « marseil », « 69001 », « Saint-Éti » sur le site déployé, choisir, enregistrer, recharger | communes proposées et valeur conservée | N |
