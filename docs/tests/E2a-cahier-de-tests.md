# Cahier de tests — Étape 2a
**A** = automatisé (vitest) · **I** = intégration base Supabase · **M** = manuel

## Profil (API)
| ID | Exigence | Scénario | Résultat attendu | Statut |
|---|---|---|---|---|
| T80 | F01 | GET /me sans jeton | 401 | A |
| T81 | F01 | GET /me | 200, profil complet, **sans e-mail** | A |
| T82 | F01 | GET /me, jeton valide sans profil | 404 `PROFILE_NOT_FOUND` | A |
| T83 | F02 | PATCH /me nom, ville, pseudo `Alice_2` | 200, pseudo stocké `alice_2` | A |
| T84 | S01 | PATCH /me avec `role` et `status` | 200, rôle et statut inchangés | A |
| T85 | F02 | PATCH /me avec `{}` ou `{role}` seul | 400 | A |
| T86 | F02 | Pseudo `a b` ou `ab` | 400 | A |
| T87 | F02 | Pseudo déjà pris | 409 `USERNAME_TAKEN` | A |
| T88 | F02 | Nom contenant du HTML | balises supprimées | A |
| T89 | S03 | PATCH /me, compte suspendu | 403 `ACCOUNT_SUSPENDED` | A |
| T90 | S03 | POST /events, compte suspendu | 403 `ACCOUNT_SUSPENDED` | A |
| T130 | F06 | GET /me sans choix de thème | `theme: null` | A |
| T131 | F02 | PATCH /me `theme: "chaleureux"` | 200, thème enregistré et relu par GET /me | A |
| T132 | F02 | PATCH /me `theme: "rose"` | 400 | A |
| T133 | F02 | PATCH /me `theme: null` | 200, retour au thème par défaut | A |
| T134 | F02 | PATCH /me avec le seul champ `theme` | 200 (pas un corps vide) | A |

## Administration (API)
| ID | Exigence | Scénario | Résultat attendu | Statut |
|---|---|---|---|---|
| T91 | S02 | GET /admin/users sans jeton | 401 | A |
| T92 | S02 | GET /admin/users, rôle `user` | 403 `FORBIDDEN` | A |
| T93 | S02 | GET /admin/users, rôle `moderator` | 403 | A |
| T94 | F03 | GET /admin/users, admin | 200, `items`, `total`, e-mail présent | A |
| T95 | F03 | Filtres `q`, `role`, `status` | résultats filtrés | A |
| T96 | F03 | `pageSize=51` | 400 | A |
| T97 | S03 | Admin suspendu | 403 `ACCOUNT_SUSPENDED` | A |
| T98 | F04 | PATCH role `moderator` | 200, rôle changé | A |
| T99 | F04 | PATCH status `suspended` | 200, statut changé | A |
| T100 | F04 | Corps vide ou rôle inconnu | 400 | A |
| T101 | S04 | Admin se modifie lui-même | 403 `CANNOT_MODIFY_SELF` | A |
| T102 | F04 | PATCH id inconnu | 404 | A |
| T103 | S02 | PATCH par `user` ou `moderator` | 403 | A |
| T104 | F05 | DELETE | 204, profil supprimé | A |
| T105 | S04 | Admin se supprime lui-même | 403 `CANNOT_MODIFY_SELF` | A |
| T106 | S02 | DELETE par non-admin | 403 | A |
| T107 | F05 | DELETE id inconnu | 404 | A |
| T108 | S02 | Jeton avec revendication « admin », rôle `user` en base | 403 | A |
| T109 | F04 | `:id` non UUID | 400 | A |

## Base de données (intégration)
| ID | Exigence | Scénario | Résultat attendu | Statut |
|---|---|---|---|---|
| T110 | C02 | Inscription | profil créé par trigger, `user`/`active` | I |
| T111 | C02 | Métadonnées du fournisseur | nom nettoyé, pseudo `user_…` valide | I |
| T112 | S01 | Utilisateur met `role='admin'` | refusé (droits de colonne) | I |
| T113 | F02 | Utilisateur modifie son nom | accepté | I |
| T114 | S05 | Utilisateur lit le profil d'un autre | 0 ligne | I |
| T115 | S06 | `admin_list_users` par un `user` | refusé | I |
| T116 | S03 | `admin_set_user` suspend | statut `suspended`, `banned_until` posé, sessions supprimées | I |
| T117 | S04 | `admin_set_user` sur soi-même | refusé | I |
| T118 | F05 | `admin_delete_user` | compte et profil supprimés | I |
| T119 | S07 | Anonyme lit `profiles` / appelle les fonctions | refusé | I |
| T120 | S03 | Suspendu insère un événement | refusé (RLS) | I |
| T121 | S05 | `admin_list_users` par un admin | e-mails visibles | I |
| T122 | S03 | Suspendu modifie son profil | 0 ligne modifiée | I |
| T123 | S03 | Réactivation | statut `active`, `banned_until` vidé | I |
| T124 | F02 | Utilisateur choisit son thème | accepté (droit de colonne) | I |
| T125 | F02 | Thème inconnu en base | refusé (contrainte) | I |

## Connexion (manuels, après configuration des fournisseurs)
| ID | Scénario | Résultat attendu |
|---|---|---|
| M01 | Ouvrir `<URL projet>/auth/v1/authorize?provider=google` | redirection vers Google |
| M02 | Idem avec `provider=facebook` | redirection vers Facebook |
| M03 | Se connecter avec un compte Google | utilisateur visible dans Supabase *Authentication → Users*, profil créé |
| M04 | Promouvoir le premier admin (README) puis `GET /me` avec son jeton | `role: "admin"` |
