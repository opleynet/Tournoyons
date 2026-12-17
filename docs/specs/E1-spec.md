# Cahier de spécifications — Étape 1
**Socle API, authentification et événements (échecs)** — version 1.0

## 1. Objectif
Fournir le socle sécurisé de l'API (Cloudflare Worker + Hono) et la gestion des événements : consulter, rechercher et proposer un tournoi d'échecs. Le champ `sport` est présent dès le départ pour accueillir d'autres disciplines.

## 2. Hors périmètre (étapes suivantes)
Recherche par rayon (PostGIS) → E2 · covoiturage / logement → E3 · forum → E4 · modération (publication des événements `pending`) → E4 · imports automatiques → E7 · rate limiting et Turnstile → E2.

## 3. Acteurs
Visiteur (anonyme) · Utilisateur connecté (JWT Supabase) · Système.

## 4. Modèle : `events`
| Champ | Règle |
|---|---|
| id | UUID, généré |
| name | 3–120 caractères, HTML supprimé |
| sport | `chess` (défaut), `table_tennis`, `badminton` |
| description | 0–2000 caractères, HTML supprimé, optionnelle |
| start_date, end_date | `YYYY-MM-DD`, date réelle, `start_date <= end_date` |
| country | code ISO-3166 alpha-2, stocké en majuscules |
| city | 1–100 caractères, HTML supprimé |
| cadence | `blitz`, `rapid`, `classic`, optionnelle |
| website_url | URL `https://` uniquement, optionnelle |
| status | `pending` (défaut à la création), `published`, `rejected` |
| created_by | UUID de l'utilisateur, **toujours issu du jeton** |

## 5. Exigences fonctionnelles
- **E1-F01** `GET /health` renvoie 200 `{status:"ok"}`.
- **E1-F02** `GET /events/search` : filtres `q` (nom ou ville, insensible à la casse), `sport` (défaut `chess`), `country`, `from`, `to` (chevauchement : `end_date >= from` et `start_date <= to`), `cadence`, `page` (défaut 1), `pageSize` (défaut 20, max 50). Seuls les événements `published` sont renvoyés, triés par `start_date` croissante. Réponse : `{items, page, pageSize, total}`.
- **E1-F03** `GET /events/:id` : 200 si publié. Un événement non publié n'est visible que par son créateur. Sinon 404 (jamais 403, pour ne pas révéler l'existence). `:id` non UUID → 400.
- **E1-F04** `POST /events` (authentification requise) : crée un événement `pending`, renvoie 201. Les champs `status`, `created_by`, `id` envoyés par le client sont ignorés.

## 6. Exigences de sécurité
- **E1-S01** Jeton `Authorization: Bearer` vérifié : signature **ES256** contrôlée avec les clés publiques du projet (JWKS Supabase), expiration, audience `authenticated`, émetteur `<URL projet>/auth/v1`. Tout autre algorithme (dont HS256) est refusé. Aucun secret JWT n'est stocké côté Worker. Échec → 401 `UNAUTHORIZED`.
- **E1-S02** En-têtes de sécurité sur toutes les réponses (`X-Content-Type-Options: nosniff`, HSTS, etc.).
- **E1-S03** Format d'erreur unique `{error:{code,message,details?}}`. Une erreur inattendue renvoie 500 générique, sans détail interne.
- **E1-S04** Toute entrée texte est validée (Zod) puis assainie (balises HTML supprimées).
- **E1-S05** RLS Supabase : lecture limitée aux événements publiés ou propres à l'utilisateur ; insertion uniquement en `pending` avec `created_by = auth.uid()`. Le Worker interroge la base **avec le jeton de l'utilisateur**, jamais avec la clé service.

## 7. Architecture MVC
Contrôleur (`controllers/`) : HTTP + validation → Service (`services/`) : règles métier → Repository (`repositories/`) : accès Supabase (interface + implémentation).

## 8. Critères d'acceptation
Tous les tests du cahier `docs/tests/E1-cahier-de-tests.md` au vert, typecheck sans erreur, tests d'intégration RLS (T60–T63) exécutés sur Supabase local avant mise en production.
