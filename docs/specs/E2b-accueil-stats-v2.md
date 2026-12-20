# Accueil — « La communauté en chiffres » (version en colonnes, 20/12/2026)

Remplace les cartes par sport : **six colonnes**, de gauche à droite.

| Colonne | Lignes | Source |
|---|---|---|
| Membres | Inscrits (comptes actifs) ; Nouveaux (30 jours) | `public_user_stats(since)` (deux nombres, aucune donnée personnelle) |
| Tournois | Total ; À venir (fin ≥ aujourd'hui, donc en cours inclus) ; Passés (fin < aujourd'hui) | `published_event_totals(today)` : tournois publiés, tous sports |
| Covoiturage | Annonces | « Bientôt » (étape E3) |
| Logement | Annonces | « Bientôt » (étape E3) |
| Forum | Discussions | « Bientôt » (étape E4) |
| Marché | Annonces | « Bientôt » (étape E5) |

- API `GET /stats` (publique, cache 60 s) : `{ users: {total, recent}, tournaments: {total, upcoming, past}, carpools, housing, forum, market, generatedAt }` ; `null` = module non livré.
- Le nombre « À venir » est un lien vers `/tournois` (libellé accessible « Voir les N tournois à venir »).
- Comptes suspendus non comptés dans les membres.
- Disposition : 6 colonnes sur ordinateur, 2 colonnes sur téléphone ; aucune cible tactile < 44 px.

Tests : API T300–T315 (`stats.test.ts`, `supabaseStatsRepository.test.ts`), site T320–T329 (`StatsGrid.test.ts`), T240b–T241b (retour après connexion → accueil). Anciens tests par sport (T302 « par sport », T307/T308 « totals ») remplacés.
