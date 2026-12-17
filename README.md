# Tournoyons

Covoiturage, logement partagé, forum et matériel d'occasion autour des événements de loisirs et de sport — échecs en premier.

## Méthode (chaque étape)
1. `docs/specs/EX-spec.md` — cahier de spécifications
2. `docs/tests/EX-cahier-de-tests.md` — cahier de tests (chaque test a un ID)
3. Tests écrits en premier (rouge) → code minimal (vert) → refactor

## Étape 1 (livrée)
```bash
cd apps/api && npm install
npm test            # 79 tests unitaires/API
npm run typecheck
supabase test db    # T60–T63 (RLS), nécessite `supabase start`
```

## Étape 2a (livrée) : utilisateurs, rôles, administration
Spécification : `docs/specs/E2a-spec.md` · Tests : `docs/tests/E2a-cahier-de-tests.md`
Tests d'intégration en base : `supabase/tests/E2a_integration.sql` (annulés à la fin, aucune donnée conservée).

### Routes
| Route | Accès |
|---|---|
| `GET /me`, `PATCH /me` (pseudo, nom, ville, **thème** `club` / `chaleureux` / `null`) | utilisateur connecté et actif |
| `GET /admin/users`, `PATCH /admin/users/:id`, `DELETE /admin/users/:id` | admin uniquement |

### Configurer la connexion Google / Facebook / e-mail
Dans Supabase : *Authentication → Sign In / Providers*. L'adresse de retour (callback) à déclarer chez Google et Facebook est :
`https://<ref-projet>.supabase.co/auth/v1/callback`

### Créer le premier super admin
1. Connectez-vous une première fois (le profil est créé automatiquement).
2. Dans l'éditeur SQL Supabase :
```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'VOTRE_EMAIL');
```
Le rôle n'est jamais modifiable par l'API pour soi-même : toute promotion ultérieure passe par un admin (`PATCH /admin/users/:id`).

### Avertissements du contrôle de sécurité Supabase (acceptés)
`admin_list_users`, `admin_set_user`, `admin_delete_user`, `is_admin` et `is_active` sont appelables par les utilisateurs connectés. C'est voulu : les trois fonctions admin revérifient le rôle admin à chaque appel, et les deux autres ne renvoient qu'un booléen sur l'utilisateur appelant.
