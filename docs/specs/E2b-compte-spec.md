# Cahier de spécifications — Étape 2b (ajout) : inscription, profil et suppression de compte
Version 1.0

## 1. Objectif
Une personne qui clique sur « Continuer avec Google » ou envoie son e-mail **crée son compte** si elle n'en a pas, ou se reconnecte sinon. Une fois connectée, elle **arrive sur l'accueil** ; le lien « Profil » lui permet de modifier et enregistre ses informations ou **supprime son compte**, ce qui supprime aussi sa connexion.

## 2. Inscription et connexion
- **E2B-CP01** (révisé) La page `/connexion` a deux parties : **Inscription** (Google ou lien e-mail, crée le compte) et **Connexion** (Google ou lien e-mail, pour un compte existant). Par e-mail, la partie Connexion ne crée jamais de compte (`shouldCreateUser=false`) et renvoie vers Inscription. Avec Google, Supabase crée le compte si besoin dans les deux parties. Titre : « Connexion ou inscription ».
- **E2B-CP10** Le bouton Google demande toujours le choix du compte (`prompt=select_account`).
- **E2B-CP09** Au retour de Google/e-mail, le site ne refait pas l'échange du code déjà fait par le client Supabase : il vérifie d'abord la session (correctif du faux « connexion échouée »).
- **E2B-CP02** À la création, la base crée le profil automatiquement (pseudo provisoire `user_<12 caractères>`, rôle `user`, statut `active`, thème par défaut). Le rôle n'est jamais lu depuis les données envoyées par le navigateur.
- **E2B-CP03** *(modifié le 20/12/2026)* Après connexion, l'utilisateur arrive sur **l'accueil** (`/`), sauf s'il venait d'une page protégée précise (paramètre `retour` interne, voir E2B-S06).
- **E2B-CP04** Une personne déjà connectée qui ouvre `/connexion` est envoyée vers l'accueil (ou vers la page demandée par `retour`).
- **E2B-CP05** Un compte tout neuf (pseudo encore provisoire) voit un message d'accueil l'invitant à choisir son pseudo et son apparence.
- **E2B-CP06** Lien magique : à ouvrir dans le **même navigateur** que celui où il a été demandé (limite de la connexion sécurisée PKCE) ; la page d'erreur de retour le rappelle.

## 3. Profil
Nom affiché, pseudo, ville, apparence : modifiables et enregistrables (déjà livré). Le compte suspendu ne peut pas modifier son profil, mais peut **supprimer son compte**.

## 4. Suppression du compte
- **E2B-SC01 API** `DELETE /me` (authentifié) supprime le compte de l'appelant, **y compris son identité de connexion** (`auth.users`). Réponse 204, sans corps.
- **E2B-SC02** Effets en cascade : profil supprimé, sessions supprimées, ainsi que **les tournois qu'il a proposés** (publiés ou non). L'écran de confirmation le dit.
- **E2B-SC03** Un compte suspendu peut se supprimer (droit à l'effacement).
- **E2B-SC04** Le **dernier administrateur actif** ne peut pas supprimer son compte : 409 `LAST_ADMIN`. Un administrateur peut se supprimer s'il en reste un autre actif.
- **E2B-SC05** Profil absent (jeton valide, compte déjà supprimé) : 404 `PROFILE_NOT_FOUND`. Sans jeton : 401.
- **E2B-SC06** Après suppression, le jeton encore valide ne donne plus accès à rien (`GET /me` : 404 `PROFILE_NOT_FOUND` ; écritures : 403).
- **E2B-SC07 Base** Fonction `public.delete_own_account()` (`security definer`, `search_path` vide) : supprime uniquement la ligne `auth.users` de `auth.uid()` ; refuse sans utilisateur connecté ; erreurs : `28000` (non connecté), `P0002` (profil absent), `TN001` (dernier admin) ; exécutable par `authenticated` seulement (pas `anon`).
- **E2B-SC08 Site** Sur `/profil`, zone « Supprimer mon compte » repliée par défaut. Un premier clic ouvre une confirmation expliquant que l'action est **définitive** et supprime aussi les tournois proposés ; l'utilisateur doit taper `SUPPRIMER` pour activer le bouton « Supprimer définitivement ». Annuler referme la zone.
- **E2B-SC09 Site** Succès : la session locale est effacée, retour à l'accueil avec le message « Votre compte a été supprimé ». Échec : message d'erreur, rien n'est effacé localement ; `LAST_ADMIN` a son message explicite.
- **E2B-SC10** Aucune confirmation par e-mail dans cette version (l'utilisateur est déjà authentifié et saisit un mot de confirmation).

## 5. Hors périmètre
Export des données personnelles (RGPD), suppression différée avec délai de rétractation, e-mail de confirmation de suppression, code à saisir à la place du lien magique.

## 6. Critères d'acceptation
Tests T400 à T439 au vert, migration appliquée et testée sur Supabase, contrôle dans Chrome des deux thèmes, essai réel de bout en bout par l'utilisateur (M20 à M23).
