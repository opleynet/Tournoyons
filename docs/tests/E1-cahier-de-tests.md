# Cahier de tests — Étape 1
Chaque test automatisé porte son identifiant (`[T..]`) dans son titre. Statut : **A** = automatisé (vitest), **I** = intégration Supabase local (à exécuter avec `supabase start`).

| ID | Exigence | Scénario | Résultat attendu | Statut |
|---|---|---|---|---|
| T01 | F01 | GET /health | 200 `{status:"ok"}` | A |
| T02 | S02 | Toute réponse | en-têtes `nosniff` et HSTS présents | A |
| T03 | S03 | Route inconnue | 404 `NOT_FOUND` au format uniforme | A |
| T04 | S03 | Le repository lève une erreur | 500 `INTERNAL_ERROR`, aucun détail interne | A |
| T10 | S01 | Jeton valide | identifiant utilisateur extrait | A |
| T11 | S01 | Jeton expiré | rejeté | A |
| T12 | S01 | Signature par une autre clé | rejeté | A |
| T13 | S01 | Mauvaise audience | rejeté | A |
| T16 | S01 | Jeton HS256 (confusion d'algorithme) | rejeté | A |
| T17 | S01 | Mauvais émetteur | rejeté | A |
| T18 | S01 | URL du projet | émetteur et URL JWKS corrects | A |
| T14 | S01 | POST sans en-tête | 401 | A |
| T15 | S01 | En-tête mal formé / jeton invalide | 401 | A |
| T20 | F02 | Recherche | uniquement les événements publiés | A |
| T21 | F02 | Sans paramètre | sport=chess, page 1, pageSize 20 | A |
| T22 | F02 | `country=fr` | événements FR uniquement | A |
| T23 | F02 | `from` / `to` | chevauchement de dates respecté | A |
| T24 | F02 | `cadence=blitz` | blitz uniquement | A |
| T25 | F02 | `q=lyon`, `q=OPEN` | correspondance nom ou ville, sans casse | A |
| T26 | F02 | Sans filtre | tri par date de début croissante | A |
| T27 | F02 | `page=2&pageSize=2` | 1 résultat, total 3 | A |
| T28 | F02 | `pageSize=51` | 400 | A |
| T29 | F02 | `country=FRA` | 400 | A |
| T30 | F02 | `from > to` | 400 | A |
| T31 | F02 | `from=2027-02-31` | 400 | A |
| T40 | F03 | Événement publié | 200 | A |
| T41 | F03 | UUID inconnu | 404 | A |
| T42 | F03 | `:id` = "abc" | 400 | A |
| T43 | F03 | Événement pending, anonyme | 404 | A |
| T44 | F03 | Événement pending, créateur | 200 | A |
| T45 | F03 | Événement pending, autre utilisateur | 404 | A |
| T50 | F04 | Création valide | 201, `pending`, `created_by` = jeton | A |
| T51 | F04 | Corps contenant `status`, `created_by` | valeurs ignorées | A |
| T52 | F04 | Nom de 2 caractères | 400 | A |
| T53 | F04 | `end_date < start_date` | 400 | A |
| T54 | F04 | URL `http://` | 400 | A |
| T55 | S04 | Nom avec `<script>` | balises supprimées | A |
| T56 | F04 | Cadence inconnue | 400 | A |
| T57 | F04 | Corps non JSON | 400 `INVALID_JSON` | A |
| T58 | F02/F04 | Événement créé | absent de la recherche (pending) | A |
| T60 | S05 | Anonyme lit un événement pending | 0 ligne | I |
| T61 | S05 | Insertion avec `status='published'` | refusée | I |
| T62 | S05 | Insertion avec `created_by` d'un autre | refusée | I |
| T63 | S05 | Modification d'un événement par un non-créateur | refusée | I |

## Ajout : configuration du Worker
| ID | Exigence | Scénario | Résultat attendu | Statut |
|---|---|---|---|---|
| T70 | S03 | `/health` sans configuration | 200 `{status:"ok"}` | A |
| T71 | S03 | Secrets Supabase absents | 500 `CONFIG_ERROR`, aucun détail interne | A |
| T72 | S03 | `SUPABASE_URL` non https | 500 `CONFIG_ERROR` | A |
| T73 | F01 | Configuration valide, route inconnue | 404 JSON uniforme | A |
