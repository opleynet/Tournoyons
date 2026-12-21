# E3h — Cahier de tests : hébergement

Spécification : `docs/specs/E3h-hebergement-spec.md`. Tests écrits avant le code.

## API — `apps/api/tests/housing.test.ts`, T2000–T2046
- Création : fiche complète 201 sans adresse dans la réponse (T2000) ; adresse, chambres, lits obligatoires (T2001) ; bornes (T2002) ; fin au moins une nuit après le début (T2003) ; champs refusés pour un covoiturage (T2004) ; balises retirées (T2005).
- Photos : de son dossier acceptées, 9 max (T2006) ; autre hôte, dossier d'un autre membre, chemin invalide, doublons (T2007) ; refusées si le stockage n'est pas configuré (T2008).
- Adresse : visible de l'auteur (T2011), cachée aux autres membres (T2012), visible d'un invité validé et pas d'un candidat en attente (T2013), absente des listes et de la recherche (T2014).
- Candidature : 201 en attente (T2020) ; 401 / 403 / 404 (T2021) ; sa propre annonce 403 (T2022) ; dates invalides ou hors annonce (T2023) ; couchages et message invalides (T2024) ; annonce clôturée, covoiturage (T2025) ; doublon puis nouvelle candidature après refus ou retrait (T2026) ; capacité par nuit (T2027).
- Décision : valider (T2030) ; droits et états (T2031) ; capacité revérifiée à la validation (T2032) ; refuser et retirer (T2033).
- Fiche : total du séjour par invité (T2034) ; candidatures visibles de l'auteur et de leur candidat seulement (T2035) ; indicateur « complet » (T2036) ; cartes des membres (T2037).
- Historique : candidatures d'hébergement (T2040) ; séjours passés validés (T2041).
- Dépôt Supabase (base simulée) : annonce puis adresse, annonce supprimée si l'adresse échoue (T2045) ; correspondance des erreurs de validation SQL (T2046).

## Base (Supabase) — `supabase/tests/E3h_housing.sql`, T2200–T2214
Colonnes réservées à l'hébergement (T2200) ; adresse lisible de l'auteur seulement (T2201), d'un invité validé (T2202), pas d'un candidat en attente ni d'un tiers (T2203) ; insertion de l'adresse réservée à l'auteur (T2204) ; photos : chemin du stockage des annonces, dossier de l'auteur et 9 max (T2205) ; candidature : dates dans l'annonce, une seule ouverte, pas sur sa propre annonce, pas sur un covoiturage (T2206–T2208) ; validation atomique et capacité par nuit (T2209–T2210) ; refus de l'auteur seulement (T2211) ; `search_listings` renvoie photos et caractéristiques (T2212) ; `my_history` inclut les séjours (T2213) ; stockage : envoi limité au dossier du membre (T2214).

## Site — `apps/web/tests/housing.*.test.ts`, T2100–T2150
Formulaire (champs, validations, photos, envoi), fiche (galerie, caractéristiques, invités, candidature, panneau auteur, adresse), liste avec vignette, service photos, client API, historique.

## Manuels (site déployé)
- **M90** Publier un hébergement complet (adresse, 2 chambres, 3 lits, 45 m², 20 €/nuit, 1 photo principale + 2 autres) : la fiche affiche la galerie et les caractéristiques, **sans** l'adresse pour un autre membre.
- **M91** Page Hébergement et fiche du tournoi : la vignette de la photo principale s'affiche dans la liste.
- **M92** Avec le second compte : candidater (arrivée, départ, 2 couchages) → le total du séjour s'affiche ; l'adresse reste masquée.
- **M93** Avec le compte auteur : valider → l'avatar de l'invité apparaît ; avec le second compte, l'adresse s'affiche désormais.
- **M94** Refaire une candidature qui dépasse les couchages disponibles sur une nuit : message « Plus de couchage disponible ».
- **M95** « Mes candidatures » et « Mes trajets passés » montrent aussi les hébergements.
- **M96** Téléphone : formulaire et fiche sans défilement horizontal, galerie lisible, boutons ≥ 44 px.

## E3h2 : ville / quartier et total réservé

| Id | Niveau | Vérifie |
|---|---|---|
| T2050 | API | quartier facultatif, ville obligatoire (hébergement et covoiturage), 80 max |
| T2051 | API | quartier nettoyé, vide → null |
| T2052 | API | total visible de l'hébergeur et de l'invité concerné seulement |
| T2053 | API | candidat en attente : pas de total, prix par nuit visible |
| T2127/b | Site | champ Quartier envoyé nettoyé ou absent ; ville obligatoire |
| T2139/b | Site | pas de total estimé avant validation ; total null non affiché |
| T2150b | Site | « Lyon 3e (Part-Dieu) » dans les listes |
| M97 | Manuel | publier une annonce avec quartier ; avec un 2e compte, vérifier que le total n'apparaît qu'après validation |
