# Cahier de spécifications — Étape 2a
**Utilisateurs, rôles, connexion sociale et administration** — version 1.0

## 1. Objectif
Permettre à des personnes de s'inscrire et se connecter (Google, Facebook, e-mail), de gérer leur profil, et donner au super admin les moyens de gérer les comptes : lister, suspendre, changer le rôle, supprimer.

## 2. Hors périmètre
Pages web de connexion et d'administration → E2b · recherche par rayon, rate limiting, Turnstile → E2c · modération des événements, du forum et des annonces → E4 · profil public consultable par les autres → E4 (forum).

## 3. Rôles
| Rôle | Droits en E2a |
|---|---|
| `user` | gérer son propre profil, proposer un événement |
| `moderator` | idem `user` (ses pouvoirs de modération arrivent en E4) |
| `admin` (super admin) | tout `user` + gestion de tous les comptes (§6) |

Le **premier admin** n'est jamais créé par l'API : après sa première connexion, son rôle est posé directement en base (procédure documentée dans le README).

## 4. Connexion (Supabase Auth)
- **E2-C01** Fournisseurs : Google, Facebook, lien magique par e-mail. Configuration dans le tableau de bord Supabase (pas de code applicatif). Le navigateur se connecte à Supabase, puis envoie le jeton à l'API.
- **E2-C02** À la première connexion, un profil est créé automatiquement (trigger en base) : rôle `user`, statut `active`, pseudo généré `user_<12 caractères>`, nom affiché issu du fournisseur (HTML supprimé, 50 caractères max).

## 5. Modèle : `profiles`
| Champ | Règle |
|---|---|
| id | UUID = `auth.users.id`, suppression en cascade |
| username | unique, `[a-z0-9_]`, 3–30 caractères, stocké en minuscules |
| display_name | 1–50 caractères, HTML supprimé, optionnel |
| city | 1–100 caractères, HTML supprimé, optionnel |
| avatar_url | `https://` uniquement, optionnel |
| theme | `club` (sombre, sobre et classique), `chaleureux` (clair, coloré), ou vide = thème par défaut du site |
| role | `user` (défaut), `moderator`, `admin` |
| status | `active` (défaut), `suspended` |
| created_at, updated_at | automatiques |

## 6. Exigences fonctionnelles
- **E2-F01** `GET /me` : renvoie le profil de l'utilisateur connecté (sans e-mail). Profil absent → 404 `PROFILE_NOT_FOUND`.
- **E2-F02** `PATCH /me` : modifie `username`, `display_name`, `city`, `theme`. `theme: null` rétablit le thème par défaut du site. Tout autre champ (`role`, `status`, `id`…) est ignoré. Corps sans champ modifiable → 400. Pseudo déjà pris → 409 `USERNAME_TAKEN`. Thème inconnu → 400.
- **E2-F06** Le thème est renvoyé par `GET /me`. Le site l'applique à la connexion ; pour un visiteur non connecté, le navigateur le mémorise (E2b). Le thème par défaut du site peut changer sans migration, puisque « vide » signifie « défaut ».
- **E2-F03** `GET /admin/users` (admin) : liste paginée (`page`, `pageSize` ≤ 50) filtrable par `q` (pseudo, nom, ville ou e-mail), `role`, `status`. Chaque entrée contient l'e-mail. Réponse `{items, page, pageSize, total}`.
- **E2-F04** `PATCH /admin/users/:id` (admin) : change `role` et/ou `status`. Au moins un champ obligatoire. Utilisateur inconnu → 404.
- **E2-F05** `DELETE /admin/users/:id` (admin) : supprime définitivement le compte et ses données (profil, événements créés) → 204. Utilisateur inconnu → 404.

## 7. Exigences de sécurité
- **E2-S01** Un utilisateur ne peut jamais modifier son `role` ni son `status` : refus par l'API **et** par la base (droits de colonne : seuls `username`, `display_name`, `city`, `avatar_url`, `theme` sont modifiables).
- **E2-S02** Le rôle est lu **en base** à chaque appel, jamais dans le jeton. Un jeton contenant une revendication « admin » ne donne aucun droit. Non connecté → 401 ; connecté sans le rôle `admin` → 403 `FORBIDDEN`.
- **E2-S03** Compte suspendu : les écritures (`PATCH /me`, `POST /events`, actions admin) répondent 403 `ACCOUNT_SUSPENDED` ; la base refuse aussi ses écritures (RLS) ; sa connexion est refusée (`banned_until`) et ses sessions sont supprimées.
- **E2-S04** Un admin ne peut pas modifier ni supprimer **son propre** compte (403 `CANNOT_MODIFY_SELF`), pour éviter de se verrouiller hors du service.
- **E2-S05** L'e-mail n'est visible que par les admins (fonctions réservées, aucun accès direct à `auth.users`).
- **E2-S06** Les opérations admin passent par des fonctions SQL `security definer` qui revérifient elles-mêmes le rôle admin. Le Worker n'utilise toujours **jamais** la clé `service_role`.
- **E2-S07** Un utilisateur anonyme n'a aucun accès à `profiles` ni aux fonctions admin.

## 8. Architecture
Contrôleurs `meController` et `adminController` → `ProfileService` (règles métier : droits, auto-protection, suspension) → `ProfileRepository` (Supabase : table avec RLS pour le profil propre, fonctions RPC pour l'administration).

## 9. Critères d'acceptation
Tous les tests du cahier `docs/tests/E2a-cahier-de-tests.md` au vert ; typecheck sans erreur ; tests d'intégration en base (T110–T125) rejoués sur Supabase ; contrôle de sécurité Supabase sans avertissement ; tests manuels de connexion (M01–M04) réalisés après configuration des fournisseurs.

## 10. Points de vigilance
- Supprimer un compte supprime ses événements (cascade). C'est voulu (droit à l'effacement) ; une anonymisation pourra remplacer cela plus tard.
- Un jeton déjà émis reste valide jusqu'à son expiration (1 h par défaut) : c'est pourquoi l'API vérifie le statut en base à chaque écriture.
- Facebook exige, avant ouverture au public, une application en mode « Live » avec une URL de politique de confidentialité.
