# Cahier de spécifications — Étape 2b
**Site web responsive : recherche, fiche tournoi, connexion, profil et administration** — version 1.0

## 1. Objectif
Offrir une première interface utilisable sur ordinateur et téléphone, qui consomme l'API des étapes 1 et 2a : chercher un tournoi, lire sa fiche, se connecter avec Google ou par lien magique, gérer son profil (dont le thème d'affichage), et, pour l'admin, gérer les comptes.

## 2. Hors périmètre
Recherche par rayon, limitation de débit, Turnstile, CORS durci → E2c · annonces de covoiturage et de logement, messagerie → E3 · forum → E4 · marché du matériel → E5 · notifications et finitions PWA (mode hors ligne avancé, push) → E6 · création d'un tournoi depuis le site (l'API existe ; le formulaire arrive avec E3).

## 3. Choix techniques
- **SvelteKit** déployé sur **Cloudflare Workers** (adaptateur Cloudflare), dans `apps/web`. Rendu côté serveur pour la recherche et la fiche (référencement, lien partageable), îlots interactifs pour les formulaires.
- Le navigateur parle à **Supabase Auth** (Google, lien magique) avec la clé publique, puis envoie le jeton à l'API en `Authorization: Bearer`. Le site ne contacte **jamais** les tables directement : toutes les données passent par l'API (architecture MVC conservée : routes = vues, `lib/api` = accès, `lib/services` = logique).
- Aucune clé secrète dans le site. Seules `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY` et `PUBLIC_API_URL` sont exposées.
- Tests : **Vitest** + Testing Library (composants et logique), **Playwright** (parcours, fenêtre téléphone 390 px et ordinateur 1280 px).

## 4. Mise en page commune
Les deux thèmes partagent **la même mise en page** ; ils ne diffèrent que par les couleurs, les polices et les arrondis, définis par des variables CSS (« design tokens »). Maquettes de référence : canevas « Tournoyons : maquettes recherche et fiche tournoi ».

| Zone | Ordinateur (≥ 900 px) | Téléphone (< 900 px) |
|---|---|---|
| En-tête | logo, navigation (Tournois, Covoiturage, Logement, Forum, Marché), bouton Se connecter / avatar | logo seul |
| Navigation | dans l'en-tête | barre fixe en bas (Tournois, Annonces, Forum, Profil) |
| Recherche | bandeau avec titre et barre de champs sur une ligne | champs empilés |
| Résultats | lignes : bloc date, nom, lieu, pastille de cadence, bouton Voir la fiche | cartes pleine largeur |
| Pied de page | mention et sélecteur d'apparence | idem |

| Jeton | Club | Chaleureux |
|---|---|---|
| Fond | sombre `#14171A` | crème `#FFF8EF` |
| Accent | or `#C9A24B` | orange `#C2410C` |
| Titres / texte | Fraunces / Inter | Bricolage Grotesque / DM Sans |
| Arrondis | 6 px | 12 à 32 px, boutons en pilule |

## 5. Exigences fonctionnelles
- **E2B-F01 Thème.** Le thème actif se détermine dans cet ordre : choix du profil connecté (`GET /me`, `theme`) → choix mémorisé dans le navigateur (visiteur) → thème par défaut du site (`club`). Il est posé sur l'élément racine avant le premier affichage (pas de flash de l'autre thème).
- **E2B-F02 Sélecteur d'apparence.** Le pied de page propose Club / Chaleureux. Pour un visiteur, le choix est mémorisé dans le navigateur. Pour un connecté, il est enregistré par `PATCH /me`.
- **E2B-F03 Recherche.** La page `/tournois` lit ses filtres dans l'adresse (`q`, `country`, `from`, `to`, `cadence`, `page`), appelle `GET /events/search` et affiche les résultats. Une recherche est donc partageable et rechargeable. Aucun résultat → message explicite. Erreur de l'API → message et bouton Réessayer.
- **E2B-F04 Fiche tournoi.** `/tournois/:id` affiche nom, dates, lieu, cadence, description et lien officiel s'ils existent (le modèle d'événement n'a pas d'organisateur : ajouté plus tard si besoin). Identifiant inconnu → page 404 du site. Le lien officiel s'ouvre avec `rel="noopener noreferrer"`.
- **E2B-F05 Connexion.** Page `/connexion` : bouton « Continuer avec Google » et saisie d'e-mail pour un lien magique. Après connexion, retour à la page demandée. Déconnexion depuis le menu du profil.
- **E2B-F06 Profil.** `/profil` (connecté) : nom affiché, pseudo, ville, choix d'apparence (Club, Chaleureux, Par défaut du site). Enregistrement par `PATCH /me`. Pseudo pris → erreur sous le champ. Compte suspendu → bandeau explicatif, formulaire désactivé.
- **E2B-F07 Administration.** `/admin/utilisateurs` (admin seulement) : liste paginée et filtrable (recherche, rôle, statut), changement de rôle, suspension et réactivation, suppression avec confirmation. Un admin ne voit pas d'action sur sa propre ligne.
- **E2B-F08 Accès protégé.** Page connectée sans session → redirection vers `/connexion`. Page admin sans le rôle admin → page « Accès refusé » (403). Le contrôle réel reste côté API ; celui du site n'est qu'un confort.
- **E2B-F09 PWA minimale.** Manifeste (nom, icônes, couleur), installable sur téléphone, page de secours hors ligne.

## 6. Exigences de sécurité
- **E2B-S01** Aucune clé `service_role` ni secret dans le code du site ou ses variables publiques.
- **E2B-S02** Toute donnée venant de l'API ou de l'adresse est affichée comme **texte** (pas de rendu HTML brut).
- **E2B-S03** Les liens externes ont `rel="noopener noreferrer"` ; seuls les liens `https://` sont rendus cliquables.
- **E2B-S04** En-têtes de sécurité du site : `Content-Security-Policy` (scripts du site seulement, connexion limitée à l'API et à Supabase), `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'`.
- **E2B-S05** Le jeton n'est jamais écrit dans l'adresse ni dans les journaux ; la session est gérée par le client Supabase.
- **E2B-S07** Le thème est aussi écrit dans un cookie d'affichage `theme` (valeurs `club` ou `chaleureux` uniquement, validées côté serveur) pour que le premier rendu serveur ait le bon thème. Ce cookie ne contient aucune donnée personnelle.
- **E2B-S06** Redirection après connexion limitée aux chemins internes du site (pas de redirection ouverte).

## 7. Accessibilité et ergonomie
- **E2B-A01** Contraste du texte ≥ 4,5:1 dans les deux thèmes.
- **E2B-A02** Cibles tactiles ≥ 44 px ; champs avec étiquette visible liée (`label for`) ; navigation au clavier complète ; focus visible.
- **E2B-A03** Pas de défilement horizontal à 390 px de large.
- **E2B-A04** Respect de `prefers-reduced-motion`.
- **E2B-A05** Interface en français ; dates affichées au format local (`17 mars 2027`).

## 8. Architecture
`routes/` (vues et chargement des données) → `lib/services/` (thème, session, recherche : logique pure et testable) → `lib/api/` (client HTTP typé de l'API, gestion uniforme de `{error:{code,message}}`) → API Worker. `lib/theme/` contient les jetons des deux thèmes. `lib/components/` : `SearchBar`, `EventRow`, `EventCard`, `ThemeSwitch`, `ThemeChoice`, `AppHeader`, `BottomNav`, `UserTable`.

## 9. Critères d'acceptation
Tous les tests du cahier `docs/tests/E2b-cahier-de-tests.md` au vert ; typecheck et lint sans erreur ; déploiement Cloudflare automatique réussi ; contrôle manuel M10–M14 sur un vrai téléphone ; audit Lighthouse ≥ 90 en accessibilité sur les pages recherche et fiche.

## 10. Points de vigilance
- Le réglage Google (application en mode « Test ») limite la connexion aux comptes testeurs tant que l'application n'est pas passée en production.
- Les URL de redirection Supabase Auth doivent inclure l'adresse du site déployé et `http://localhost:5173`.
- **CORS (ajouté à l'API en E2b, tests T140–T145)** : l'API n'autorise que les origines listées dans la variable `ALLOWED_ORIGINS` (jamais de joker, pas de cookies croisés). Le rendu serveur du site envoie son en-tête `Origin` : SvelteKit refuse sinon la réponse de l'API.
- La CSP du site est fixée **au build** à partir de `PUBLIC_API_URL` et `PUBLIC_SUPABASE_URL` : ces deux variables doivent donc exister dans les variables de **build** Cloudflare, pas seulement à l'exécution.
