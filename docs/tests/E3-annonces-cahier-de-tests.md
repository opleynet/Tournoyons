# E3 — Cahier de tests

## API (`tests/listings.test.ts`)
| Réf | Règle | Test |
|---|---|---|
| T1200 | E3-07 | liste/création/détail sans jeton → 401 ; compte suspendu → 403 |
| T1201 | E3-01 | création d'un covoiturage valide → 201, auteur = jeton, statut `active`, `author_name` pris du profil |
| T1202 | E3-01 | tournoi inconnu ou non publié → 404 |
| T1203 | E3-01 | hébergement en `request` → 400 |
| T1204 | E3-02 | hébergement sans `date_to`, ou `date_to` < `date_from` → 400 ; covoiturage avec `date_to` → 400 |
| T1205 | E3-02 | places hors limites (0, 9 covoiturage, 21 hébergement) → 400 |
| T1206 | E3-02 | prix négatif ou > 100000, heure invalide → 400 ; prix 0 accepté |
| T1207 | E3-03 | date à plus de 7 jours du tournoi → 400 |
| T1208 | E3-02 | description : balises retirées ; `user_id`, `status`, `author_name` du corps ignorés |
| T1209 | E3-10 | liste par tournoi : filtre `kind`, tri par date, n'inclut pas les autres tournois |
| T1210 | E3-05 | détail → annonce + réponses ; id inconnu → 404 |
| T1211 | E3-05 | l'auteur ferme/rouvre ; un autre membre → 403 ; statut invalide → 400 |
| T1212 | E3-06 | réponse valide → 201 ; vide ou > 1000 → 400 ; balises retirées |
| T1213 | E3-05 | réponse sur annonce clôturée → 409 |
| T1214 | E3-08 | suppression d'annonce : auteur ✔, admin ✔, autre membre → 403 |
| T1215 | E3-08 | suppression de réponse : auteur ✔, auteur de l'annonce ✔, admin ✔, autre → 403 |
| T1216 | E3-07 | identifiants non UUID → 400 |

## Base (`supabase/tests/E3_listings.sql`)
| Réf | Test |
|---|---|
| T1300 | anonyme : aucune lecture ni écriture |
| T1301 | membre actif : crée une annonce à son nom sur un tournoi publié ; refus sur tournoi non publié ou au nom d'un autre |
| T1302 | `author_name` posé par déclencheur, non falsifiable |
| T1303 | seules les colonnes `status` modifiables par l'auteur ; autre membre ne modifie rien |
| T1304 | suppression : auteur et admin ; pas un autre membre |
| T1305 | réponse : membre actif sur annonce active ; refus sur annonce clôturée |
| T1306 | suppression d'une annonce supprime ses réponses |
| T1307 | compte suspendu : plus de lecture ni d'écriture |

## Site
| Réf | Test |
|---|---|
| T1400–T1406 | `ListingColumns` : deux colonnes (covoiturages puis hébergements), boutons « Proposer… » en tête, compteurs, liste vide, liens « Voir … », ordre |
| T1404 | non connecté : invitation à se connecter à la place des listes (dans T1400–T1406) |
| T1410–T1416 | `ListingForm` : champs selon le type, validation, envoi |
| T1420–T1430 | `ListingDetail` : détail, réponses, formulaire, actions de l'auteur |
| T1431 | client API : routes et corps |
| T1440–T1442 | `listings` : prix, période, libellés |

## Manuels (utilisateur)
- **M60** Ouvrir une fiche tournoi : deux colonnes à droite (Covoiturages puis Hébergements).
- **M61** Proposer un covoiturage, puis un hébergement ; ils apparaissent dans la bonne colonne.
- **M62** Avec un second compte : ouvrir l'annonce, répondre ; l'auteur voit la réponse, peut clôturer puis supprimer.

## Pages Covoiturage / Logement
| Réf | Règle | Test |
|---|---|---|
| T1250–T1258 | E3-14/15/16 | API `listings.search.test.ts` : accès, type, tri, région/département/tournoi/texte/date, pagination, pas de donnée personnelle |
| T1260–T1268 | E3-16 | SQL `search_listings` : ordre, tournoi publié seulement, filtres, joker `%` neutralisé, total, pagination, suspendu, anonyme |
| T1432 | E3-16 | client API |
| T1450–T1454 | E3-15 | `listingFilters` |
| T1460–T1464 | E3-15 | `ListingSearchBar` |
| T1470–T1475 | E3-14 | `ListingResults` |
| M63 | | Menu → Covoiturage : liste, filtre région puis département, recherche « open », onglet Hébergements |

## Étapes et villes
| Réf | Règle | Test |
|---|---|---|
| T1220–T1223 | E3-19/20 | API : étapes ordonnées, nettoyées, ≤ 5, refusées pour un hébergement, visibles en liste et détail |
| T1280–T1283 | E3-19 | SQL : étapes ordonnées ; > 5, vide, hébergement refusés |
| T1417–T1420c | E3-18/19 | `ListingForm` : villes proposées, ajout/retrait d'étapes, ordre, limite 5 |
| T1443, T1407, T1420b, T1470b | E3-20 | affichage du trajet |
| M64 | | Proposer un covoiturage : départ « lyo » → Lyon (69) ; « Ajouter une étape » ×2 ; publier ; le trajet s'affiche partout |
