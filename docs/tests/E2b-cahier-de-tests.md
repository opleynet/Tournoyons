# Cahier de tests — Étape 2b
**C** = composant / logique (Vitest + Testing Library) · **E** = parcours bout en bout (Playwright) · **M** = manuel

## Thème
| ID | Exigence | Scénario | Résultat attendu | Type |
|---|---|---|---|---|
| T200 | F01 | Aucun choix, aucun profil | thème `club` | C |
| T201 | F01 | Choix mémorisé `chaleureux`, visiteur | thème `chaleureux` | C |
| T202 | F01 | Profil connecté `theme: "club"`, choix mémorisé `chaleureux` | le profil l'emporte : `club` | C |
| T203 | F01 | Profil connecté `theme: null`, choix mémorisé `chaleureux` | `chaleureux` | C |
| T204 | F01 | Valeur mémorisée inconnue (`rose`) | ignorée, thème par défaut | C |
| T205 | F01 | Premier affichage avec thème `chaleureux` | l'attribut de thème est présent dans le HTML serveur (pas de flash) | E |
| T206 | F02 | Visiteur clique sur Chaleureux | thème appliqué, valeur mémorisée, aucun appel API | C |
| T207 | F02 | Connecté clique sur Chaleureux | `PATCH /me {theme}` appelé, thème appliqué | C |
| T208 | F02 | `PATCH /me` échoue | thème précédent rétabli, message d'erreur | C |
| T209 | F02 | `aria-pressed` | vrai uniquement sur le thème actif | C |

## Recherche
| ID | Exigence | Scénario | Résultat attendu | Type |
|---|---|---|---|---|
| T210 | F03 | Adresse `/tournois?q=paris&cadence=rapide` | champs préremplis, API appelée avec ces filtres | C |
| T211 | F03 | Soumission du formulaire | adresse mise à jour avec les filtres non vides seulement | C |
| T212 | F03 | Résultats | une ligne par tournoi : date, nom, lieu, cadence, lien fiche | C |
| T213 | F03 | Aucun résultat | message « Aucun tournoi » | C |
| T214 | F03 | API en erreur 500 | message d'erreur et bouton Réessayer | C |
| T215 | F03 | Pagination | page suivante change `page` dans l'adresse | C |
| T216 | F03 | Dates `from` après `to` | erreur affichée sous le champ, pas d'appel API | C |
| T217 | S02 | Nom de tournoi `<img src=x onerror=alert(1)>` | affiché tel quel comme texte, aucun élément `img` créé | C |
| T218 | F03 | Parcours : saisir une ville, rechercher, ouvrir une fiche | la fiche s'affiche | E |

## Fiche tournoi
| ID | Exigence | Scénario | Résultat attendu | Type |
|---|---|---|---|---|
| T220 | F04 | Tournoi complet | nom, dates, lieu, cadence, organisateur, lien affichés | C |
| T221 | F04 | Champs facultatifs absents | pas de ligne vide ni de lien cassé | C |
| T222 | F04 | Identifiant inconnu (404 API) | page 404 du site | C |
| T223 | S03 | Lien officiel `https://…` | `rel="noopener noreferrer"`, `target="_blank"` | C |
| T224 | S03 | Lien officiel `javascript:alert(1)` | rendu comme texte, non cliquable | C |
| T225 | A05 | Dates | format français (`17 mars 2027`) | C |

## Connexion et session
| ID | Exigence | Scénario | Résultat attendu | Type |
|---|---|---|---|---|
| T230 | F05 | Clic sur Google | `signInWithOAuth` appelé avec le fournisseur `google` et l'adresse de retour du site | C |
| T231 | F05 | E-mail valide, envoi | `signInWithOtp` appelé, message « Vérifiez votre boîte mail » | C |
| T232 | F05 | E-mail invalide | erreur sous le champ, aucun appel | C |
| T233 | F08 | Page `/profil` sans session | redirection vers `/connexion?retour=/profil` | C |
| T234 | S06 | `retour=https://evil.example` ou `//evil.example` | ignoré, retour à l'accueil | C |
| T235 | S06 | `retour=/profil` | accepté | C |
| T236 | F05 | Déconnexion | session effacée, retour à l'accueil, en-tête « Se connecter » | C |
| T237 | S05 | Jeton | absent de l'adresse et du stockage applicatif hors client Supabase | C |
| T238 | F08 | Connexion avec le jeton de test, appel `/me` | requête envoyée avec `Authorization: Bearer` | C |

## Profil
| ID | Exigence | Scénario | Résultat attendu | Type |
|---|---|---|---|---|
| T240 | F06 | Affichage | champs préremplis depuis `GET /me` | C |
| T241 | F06 | Enregistrer nom, pseudo, ville | `PATCH /me` avec ces trois champs | C |
| T242 | F06 | Pseudo pris (409) | message sous le champ pseudo | C |
| T243 | F06 | Pseudo `a b` | erreur avant envoi | C |
| T244 | F06 | Choix « Par défaut du site » | `PATCH /me {theme:null}` | C |
| T245 | F06 | Compte suspendu | bandeau explicatif, formulaire désactivé | C |
| T246 | F06 | Choix d'un thème dans le profil | aperçu immédiat, enregistré au clic sur Enregistrer | C |
| T247 | F06 | Parcours : se connecter (jeton de test), changer de thème, recharger | le thème choisi persiste | E |

## Administration
| ID | Exigence | Scénario | Résultat attendu | Type |
|---|---|---|---|---|
| T250 | F08 | Rôle `user` sur `/admin/utilisateurs` | page « Accès refusé » | C |
| T251 | F07 | Admin : liste | lignes avec pseudo, e-mail, rôle, statut | C |
| T252 | F07 | Recherche, filtres rôle et statut | `GET /admin/users` appelé avec les paramètres | C |
| T253 | F07 | Suspendre | `PATCH` avec `status: suspended`, ligne mise à jour | C |
| T254 | F07 | Réactiver | `PATCH` avec `status: active` | C |
| T255 | F07 | Changer le rôle en `moderator` | `PATCH` avec `role` | C |
| T256 | F07 | Supprimer | confirmation demandée, `DELETE` seulement après accord | C |
| T257 | F07 | Ligne de l'admin connecté | aucune action disponible | C |
| T258 | F07 | Erreur 403 de l'API | message clair, liste inchangée | C |

## Sécurité, accessibilité, PWA
| ID | Exigence | Scénario | Résultat attendu | Type |
|---|---|---|---|---|
| T260 | S01 | Recherche de `service_role` dans le code et le bundle du site | aucune occurrence | C |
| T261 | S04 | En-têtes de toute réponse | CSP, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'` | E |
| T262 | A01 | Contraste texte/fond, thème Club | ≥ 4,5:1 | C |
| T263 | A01 | Contraste texte/fond, thème Chaleureux | ≥ 4,5:1 | C |
| T264 | A02 | Tous les champs | étiquette liée, focus visible | C |
| T265 | A02 | Parcours au clavier de la recherche | Tab atteint chaque champ et le bouton, Entrée lance la recherche | E |
| T266 | A03 | Recherche, fiche et profil à 390 px | pas de défilement horizontal | E |
| T267 | A02 | Boutons et liens de la navigation | hauteur ≥ 44 px | E |
| T268 | F09 | Manifeste | nom, icônes 192 et 512, `display: standalone` | C |
| T269 | F09 | Hors ligne | page de secours affichée | E |

## Tests manuels
| ID | Scénario | Résultat attendu |
|---|---|---|
| M10 | Ouvrir le site sur un vrai téléphone, chercher un tournoi | mise en page conforme à la maquette |
| M11 | Se connecter avec Google sur le site déployé | retour connecté, profil visible |
| M12 | Changer de thème dans le profil, se connecter sur un autre appareil | le thème suit le compte |
| M13 | Admin : suspendre un compte de test, tenter de s'y connecter | connexion refusée |
| M14 | Installer le site sur l'écran d'accueil | icône et ouverture en plein écran |

## Tests ajoutés à l'API (CORS)
| ID | Scénario | Résultat attendu | Type |
|---|---|---|---|
| T140 | Préflight d'une origine autorisée | 204, origine renvoyée, méthodes et `Authorization` permis | A |
| T141 | Requête d'une origine autorisée | origine renvoyée, `Vary: Origin` | A |
| T142 | Origine non autorisée | aucun en-tête CORS | A |
| T143 | Aucune liste configurée | CORS fermé | A |
| T144 | Toute réponse | jamais `*`, jamais `Allow-Credentials` | A |
| T145 | Liste avec espaces, vides ou `*` | entrées invalides ignorées | A |

## Résultats d'exécution (étape 2b)
- **Site** : 89 tests automatisés au vert (`npm test` dans `apps/web`), `svelte-check` sans erreur ni avertissement, build Cloudflare réussi.
- **API** : 85 tests au vert (79 existants + T140–T145), `tsc` sans erreur.
- **Parcours dans Chrome** (scripts `apps/web/e2e/`, site compilé + fausse API locale) : T205, T206, T218, T233, T261 (en-têtes), T265, T266, T267 contrôlés et conformes ; page 404 du site conforme.
- **Pas encore automatisés sous Playwright** (contrôlés à la main ou en attente) : T247 (profil connecté), T269 (hors ligne). Ils exigent une vraie session Supabase : à rejouer avec M11 et M12.
- **Manuels M10–M14** : à faire après déploiement sur Cloudflare.
