# E3c — Cahier de tests : frais, candidatures, places en avatars, avatar de profil

Spécification : `docs/specs/E3c-covoiturage-frais-candidatures-spec.md`. Méthode : tests écrits avant le code (TDD).

## Automatisés — API (`apps/api/tests`)
| Réf. | Exigence | Cas |
|---|---|---|
| T1600–T1606 | E3C-02..05 | arrondi 10 cts, voiture pleine, 1 place, coût nul, passagers réels, passagers multiples, point hors limites |
| T1610–T1611 | E3C-01 | coordonnées d'une commune (« Nom (dép) ») ; introuvable / panne → null |
| T1612–T1616 | E3C-01 | distances OSRM : requête unique, ville introuvable, panne, réponse invalide, nombre de points, 0 km |
| T1620–T1623 | E3C-01 | création : distances calculées, coût au km défaut 15 / bornes, échec du routage, pas de routage pour demande/hébergement |
| T1630–T1636 | E3C-06 | candidature : 201, accès (401/403/404), auteur refusé, entrées invalides, doublon 409, annonce close / demande / hébergement 409, voiture pleine 409 |
| T1640–T1650 | E3C-07..09 | valider (étape insérée + km recalculés), début de trajet, ville déjà sur le trajet, ville de départ, droits (auteur seul), déjà traitée, plus de place, 6ᵉ étape, routage en échec, refuser, retirer |
| T1660–T1665 | E3C-03..04, 10 | frais voiture pleine, frais passagers recalculés, sans distances, visibilité des candidatures, cartes de membres (aucun e-mail), hébergement |
| T1670–T1672 | E3C-13 | avatar : adresse du stockage dans son dossier, refus (externe, http, dossier d'autrui, chemin tordu), retrait |

## Automatisés — base (Supabase, `begin … rollback`) T1500–T1515
Candidature créée / doublon refusé / auteur ne candidate pas / visibilité (auteur, autre membre) / validation réservée à l'auteur / étape + km mis à jour / acceptée visible de tous / plus de place / refus / pas de validation hors fonction / cartes de membres / anonyme refusé / avatar externe refusé / avatar du stockage accepté. Fichier : `supabase/tests/E3c_requests.sql`.

## Automatisés — site (`apps/web/tests`)
| Réf. | Cas |
|---|---|
| T1700–T1701 | frais des listes (« Dès 18,80 € par personne », « Gratuit », « Frais à discuter ») |
| T1710–T1712 | initiales, fichier accepté (JPEG/PNG/WebP, ≤ 8 Mo), chemin de stockage aléatoire dans le dossier du membre |
| T1713–T1720 | composant Avatar (initiales, photo, http refusé) ; éditeur : envoi, mauvais format, échec, retrait |
| T1730–T1734 | places en avatars : « + » par place libre, passager accepté, auteur sans bouton, annonce close, demande de place |
| T1740–T1743 | candidature : envoi, ville vide, en attente + retrait, refusée |
| T1750–T1753 | validation : valider, refuser, zone masquée aux autres, échec |
| T1760–T1762 | tableau des frais, « Frais à discuter », avatar du conducteur |
| T1412, T1412b, T1412c | formulaire : coût au km (0,15 par défaut, ≤ 1 €, 0 = gratuit, absent pour une demande) |

## Manuels (à faire sur le site déployé, avec un second compte de test)
- **M70** Profil → « Choisir une photo » : la photo carrée apparaît ; « Retirer la photo » la supprime ; un GIF est refusé.
- **M71** Créer un covoiturage Paris → étape Dijon, 3 places, 0,15 €/km : le détail affiche des frais cohérents avec la distance routière.
- **M72** Depuis le second compte : appuyer sur « + », choisir Mâcon, « Je monte après Dijon », envoyer.
- **M73** Depuis le compte auteur : la candidature apparaît ; « Valider » ajoute Mâcon au trajet, l'avatar du second compte occupe une place, les frais sont recalculés.
- **M74** « Refuser » / « Retirer ma candidature » : la candidature disparaît pour l'auteur.
- **M75** Quand toutes les places sont prises : « Voiture complète », plus de « + ».
