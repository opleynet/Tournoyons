# Cahier de tests — Étape 2b (ajout) : inscription, profil et suppression de compte
**A** = API · **I** = base · **C** = composant/logique · **N** = navigateur · **M** = manuel

| ID | Exigence | Scénario | Résultat attendu | Type |
|---|---|---|---|---|
| T400 | SC05 | DELETE /me sans jeton | 401 | A |
| T401 | SC01 | Utilisateur supprime son compte | 204, sans corps, profil disparu | A |
| T402 | SC03 | Compte suspendu | 204 | A |
| T403 | SC04 | Seul administrateur actif | 409 `LAST_ADMIN`, compte conservé | A |
| T404 | SC04 | Administrateur avec un autre admin actif | 204 | A |
| T405 | SC04 | Autre admin suspendu seulement | 409 `LAST_ADMIN` | A |
| T406 | SC05 | Jeton valide, profil déjà supprimé | 404 `PROFILE_NOT_FOUND` | A |
| T407 | SC06 | Même jeton après suppression | GET /me : 404 `PROFILE_NOT_FOUND` ; PATCH /me : 403 | A |
| T408 | SC01 | Les autres comptes ne sont pas touchés | profils des autres inchangés | A |
| T409 | SC01 | Corps ou paramètres inutiles | ignorés, 204 | A |
| T410 | SC07 | `delete_own_account` appelée par un connecté | ligne `auth.users` supprimée, profil supprimé en cascade | I |
| T411 | SC02 | Le connecté avait un tournoi | tournoi supprimé en cascade | I |
| T412 | SC07 | Appelée par `anon` | refusée | I |
| T413 | SC04 | Seul admin actif | erreur `LAST_ADMIN` (TN001), rien supprimé | I |
| T414 | SC03 | Compte suspendu | supprimé | I |
| T415 | SC07 | Autres utilisateurs | intacts | I |
| T416 | SC07 | Contrôle de sécurité Supabase | seul avertissement attendu : fonction `security definer` exécutable par connectés | I |
| T417 | SC07 | Fonction appelée sans utilisateur | erreur `28000` | I |
| T418 | SC07 | Dépôt Supabase : codes d'erreur de la fonction | `TN001` → dernier admin, `P0002` → introuvable, autre → erreur propagée | A |
| T420 | CP03 | `safeReturnPath(null, '/profil')` | `/profil` | C |
| T421 | CP03 | `safeReturnPath('https://evil', '/profil')` | `/profil` | C |
| T422 | CP03 | `safeReturnPath('/tournois', '/profil')` | `/tournois` | C |
| T423 | SC09 | Client API `deleteMe` | `DELETE /me`, jeton envoyé, 204 géré | C |
| T424 | SC09 | Service d'authentification `forgetSession` | `signOut({scope:'local'})`, sans appel réseau obligatoire | C |
| T425 | SC08 | Zone de suppression au chargement | repliée : pas de champ de confirmation | C |
| T426 | SC08 | Clic sur « Supprimer mon compte » | confirmation visible avec avertissement tournois | C |
| T427 | SC08 | Bouton définitif | désactivé tant que le mot n'est pas exactement `SUPPRIMER` | C |
| T428 | SC08 | Mot exact saisi puis clic | `ondelete` appelé une fois | C |
| T429 | SC08 | Annuler | zone repliée, champ vidé, `ondelete` non appelé | C |
| T430 | SC09 | Échec générique | message d'erreur, bouton réactivé | C |
| T431 | SC09 | `LAST_ADMIN` | message « dernier administrateur » | C |
| T432 | SC09 | Pendant l'appel | bouton désactivé (pas de double envoi) | C |
| T433 | CP05 | Profil avec pseudo provisoire | message d'accueil | C |
| T434 | CP05 | Profil avec pseudo choisi | pas de message d'accueil | C |
| T435 | CP01/04 | Page de connexion dans Chrome | titre « Connexion ou inscription », deux parties | N |
| T436 | SC08 | Zone de suppression dans Chrome, deux thèmes, 390 px | visible, cibles ≥ 44 px, pas de défilement horizontal | N |
| M20 | CP01/03 | Se connecter avec Google (compte neuf) | arrivée sur `/profil`, message d'accueil | M |
| M21 | CP01/06 | Se connecter par e-mail | lien reçu, arrivée sur `/profil` | M |
| M22 | SC01/09 | Supprimer le compte de test | retour accueil, message ; la ligne a disparu de Supabase > Authentication > Users | M |
| M23 | SC09 | Se reconnecter avec la même adresse | nouveau compte vierge | M |

## Résultats d'exécution
- **API** : 112 tests au vert (T400 à T409, T418), `tsc` sans erreur.
- **Base** : migrations 0007 et 0008 appliquées sur Supabase. Script `supabase/tests/E2b_delete_account.sql` : T404, T410 à T415 et T417 OK, tout annulé (base remise à 1 utilisateur, 1 admin, 0 tournoi). Premier essai en échec : le code d'erreur `P0004` est réservé par PostgreSQL (assert_failure) et n'est pas attrapé par `when others` ; remplacé par `TN001` (migration 0008) et verrouillé par un test (un `P0004` n'est pas pris pour « dernier admin »).
- **Site** : 120 tests au vert, `svelte-check` sans erreur.
- **Chrome** (`apps/web/e2e/compte.py`, session simulée, fausse API) : T433, T435, T436 conformes dans les deux thèmes à 390 px (pas de défilement horizontal, aucune cible < 44 px) ; suppression : bouton désactivé avant saisie, actif après `SUPPRIMER`, retour sur `/?compte=supprime` avec le message, session locale effacée.
- **À faire par l'utilisateur** : M20 à M23 (connexion réelle Google et e-mail, suppression d'un compte de test).

| T240–T241 | CP01 | `sendMagicLink` inscription / connexion | `shouldCreateUser` true / false | O (auto) |
| T242–T245 | CP09 | `completeSignIn` : session déjà là, échange de secours, échecs | succès sans double échange ; échec sinon | O (auto) |
| T250–T251 | CP01 | LoginForm mode inscription ; deux formulaires | libellés distincts, ids e-mail distincts | O (auto) |
| T246 | CP10 | Google : `prompt=select_account` | choix du compte Google toujours proposé | O (auto) |
