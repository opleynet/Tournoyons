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


## Étape 2b : site web (`apps/web`)
SvelteKit sur Cloudflare Workers. Deux thèmes (Club, Chaleureux), une seule mise en page. Spécification : `docs/specs/E2b-spec.md`, tests : `docs/tests/E2b-cahier-de-tests.md`.

```bash
cd apps/web && npm ci
cp .env.example .env     # puis adapter PUBLIC_API_URL
npm run dev              # http://localhost:5173
npm test                 # 120 tests
npm run typecheck && npm run build
```

### Déploiement Cloudflare (second Worker : `tournoyons-web`)
1. Workers & Pages > Créer > Importer le dépôt GitHub `opleynet/Tournoyons`.
2. Répertoire racine : `apps/web` · commande de build : `npm ci && npm run typecheck && npm test && npm run build` · commande de déploiement : `npx wrangler deploy`.
3. Variables **de build et d'exécution** (Production) : `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, `PUBLIC_API_URL` (adresse du Worker `tournoyons-api`). La CSP est calculée au build, donc les variables de build sont indispensables.
4. Sur le Worker **API** : la variable `ALLOWED_ORIGINS` est dans `apps/api/wrangler.toml` (section `[vars]`, à modifier là et non dans le tableau de bord, qui serait écrasé au déploiement) ; = adresse du site (ex. `https://tournoyons-web.<compte>.workers.dev`), séparées par des virgules si plusieurs (ajouter `http://localhost:5173` pour le développement).
5. Supabase > Authentication > URL Configuration : `Site URL` = adresse du site ; `Redirect URLs` : `https://<site>/auth/callback` et `http://localhost:5173/auth/callback`.

### Contrôles navigateur locaux
`apps/web/e2e/` : `fausse-api.py` (API factice sur le port 8788), `parcours.py` et `captures.py` (Playwright Python avec Chrome). Lancer le site compilé avec `vite preview`.

### Page d'accueil et statistiques
`/` affiche, par sport, le nombre de tournois, covoiturages, logements, sujets de forum et annonces du marché. Seuls les tournois existent pour l'instant ; les autres modules affichent « Bientôt » (valeur `null` dans `GET /stats`). Spécification : `docs/specs/E2b-accueil-spec.md`. Migration `0006_event_counts.sql` (fonction `published_event_counts`, `security invoker`) à appliquer avant de déployer l'API.

### Compte : inscription, profil, suppression
Google et lien magique créent le compte à la première connexion ; on arrive ensuite sur `/profil`. `DELETE /me` supprime le compte, la connexion (`auth.users`), le profil, les sessions et les tournois proposés. Le dernier administrateur actif ne peut pas se supprimer (409 `LAST_ADMIN`). Spécification : `docs/specs/E2b-compte-spec.md`. Migrations `0007` et `0008` (fonction `delete_own_account`, `security definer`, exécutable par `authenticated` uniquement) à appliquer avant de déployer l'API.

Réglages Supabase nécessaires pour la connexion réelle : Authentication > Providers > Google activé ; Authentication > URL Configuration : `Site URL` = adresse du site et `Redirect URLs` contenant `https://<site>/auth/callback` (et `http://localhost:5173/auth/callback`). Le service d'e-mails par défaut de Supabase est limité à quelques messages par heure : prévoir un SMTP personnalisé avant l'ouverture au public.
