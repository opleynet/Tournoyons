# E7b — Cahier de tests

| Réf | Règle | Test |
|---|---|---|
| T820–T825 | E7B-07 | API `ffe.test.ts` : lecture de l'annuaire des clubs, nom exact, ambigu, échec toléré |
| T931b | E7B-05 | API `importService` : département/région des lignes importées |
| T1000–T1004 | E7B-04 | API `geo.test.ts` : régions, départements, normalisation |
| T1010–T1015 | E7B-04 | API `events.geo.test.ts` : filtres région/département |
| T1100–T1103 | E7B-02 | Web `pageItems` |
| T1104–T1107 | E7B-02 | Web `Pagination` (liens, page courante, pas de précédente/suivante) |
| T215 | E7B-02 | Web `ResultList` branché sur la pagination |
| T1110–T1115 | E7B-01, 03 | Web `filters` : région/département, mois en cours par défaut, `from=` vide |
| T1120–T1128 | E7B-06 | Web `zone` : ville, club, priorité, cas inconnus |
| T1130–T1138 | E7B-03, 09 | Web `SearchBar` |
| T1139 | E7B-04 | Web client `getGeoFrance` |
| T1140 | E7B-01 | Web `todayParis` |
| SQL | E7B-05 | Migration 0013 : import stocke zone, conserve en cas de liste seule |

## Manuels (utilisateur)
- **M50** Admin → Imports tournois : relancer l'import (les tournois déjà en base n'ont pas encore de région/département).
- **M51** Profil → « Enregistrer et récupérer mes infos » : mémorise le département de votre club.
- **M52** Ouvrir **Tournois** connecté avec une ville du type « Lyon (69) » : Pays France, Région Auvergne-Rhône-Alpes, Département 69 présélectionnés, résultats déjà filtrés.
- **M53** Page 2, 3… : numéros cliquables, filtres conservés.
