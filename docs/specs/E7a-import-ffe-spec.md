# Étape 7a — Import des tournois FFE (annonces à venir et en cours)

## Objectif
Remplir le site avec les tournois annoncés sur echecs.asso.fr (cadence lente, 1 h K.O., rapide, blitz), sans doublon, avec le détail de chaque fiche. Lancement par un bouton réservé à l'admin, puis mise à jour automatique chaque dimanche.

## Sources (pages publiques FFE)
- Liste : `GET /ListeTournois.aspx?Action=ANNONCE&Level=n` (1 lente, 2 « 1 h K.O. », 3 rapide, 4 blitz). 40 lignes par page, pages suivantes par envoi de formulaire ASP.NET (`__EVENTTARGET=ctl00$ContentPlaceHolderMain$PagerHeader`, argument = numéro de page).
- Ligne : numéro FFE (Ref), ville, département, nom, date de début **sans année** (« 20 déc. »), type d'homologation.
- Fiche : `GET /FicheTournoi.aspx?Ref=<Ref>` : nom, lieu (« 92 - RUEIL MALMAISON »), dates complètes, nombre de rondes, cadence (« 50' + [10''] »), appariements, organisateur, arbitre, adresse, contact, tarifs senior/jeune, texte d'annonce.

## Exigences
- **E7A-01** Lecture de la liste : chaque ligne donne Ref, ville, département, nom, jour et mois ; le jour/mois est complété par l'année la plus proche du présent (annonces : de 60 jours dans le passé à 10 mois dans le futur).
- **E7A-02** Pagination : on suit les pages 1, 2, 3… jusqu'à la dernière (plafond 30 pages), en renvoyant les champs cachés ASP.NET de la page précédente ; arrêt dès qu'une page ne contient plus de ligne nouvelle.
- **E7A-03** Lecture de la fiche : dates complètes (début, fin), rondes, cadence, organisateur, arbitre, adresse, tarifs, annonce (texte brut, 2000 caractères max). Fiche inexistante ou illisible : ignorée, jamais d'invention.
- **E7A-04** Cadence du site : Level 1 → `classic`, 2 et 3 → `rapid`, 4 → `blitz`.
- **E7A-05** Un tournoi importé est `published`, `country = FR`, `sport = chess`, `website_url` = fiche FFE (https), `source = 'ffe'`, `source_ref = Ref`. Réimporter met à jour la ligne existante (pas de doublon : unicité `(source, source_ref)`).
- **E7A-06** Sécurité : textes nettoyés (balises retirées, longueurs bornées) ; hôtes appelés fixes (`www.echecs.asso.fr`) ; Ref = chiffres seulement ; aucune redirection suivie ; délai 5 s par appel ; pas plus de 40 appels sortants par requête.
- **E7A-07** Lancement manuel : `POST /admin/import/ffe` (admin uniquement, 401/403 sinon) ; deux étapes : `{ "step": "list", "level": 1..4 }` importe les lignes d'un niveau ; `{ "step": "details", "limit": ≤ 20 }` complète les fiches manquantes. Réponses : compteurs (`imported`, `updated`, `remaining`).
- **E7A-08** Lancement automatique : un déclencheur Cloudflare (cron `*/5 4-7 * * 7`) s'exécute toutes les 5 minutes le dimanche de 04:00 à 07:55 UTC ; chaque exécution fait un pas (pas 0 à 3 : les quatre listes ; ensuite un lot de 20 fiches), pour rester sous la limite d'appels sortants d'un Worker ; il s'authentifie par un secret propre à l'import (jamais la clé `service_role`) ; la base n'accepte, par ce secret, que l'écriture de tournois `source = 'ffe'`.
- **E7A-09** Écriture en base par la fonction `import_events(p_events jsonb, p_token text)` (SECURITY DEFINER) : autorisée à un admin connecté ou au porteur du secret ; elle ne fait qu'insérer/mettre à jour des lignes `source = 'ffe'`.
- **E7A-10** Page admin : bouton « Importer les tournois FFE » avec progression par niveau puis par lots de fiches, résultat final et erreurs lisibles.
- **E7A-11** Menu d'administration : un lien « Admin » en haut du site (admin seulement) ouvre une page à deux sous-onglets, « Utilisateurs » (`/admin/utilisateurs`) et « Imports tournois » (`/admin/imports-tournois`, ex-« Import FFE »).
- **E7A-12** Encart « État des tournois » en tête de « Imports tournois » : date et heure (Paris) du dernier import, son mode (**Automatique** = tâche du dimanche, **Manuel** = bouton, avec le nom de l'admin), nombre de tournois publiés **valides à ce jour** (fin ≥ aujourd'hui) et nombre de tournois **passés** (fin < aujourd'hui), tous tournois publiés confondus. Rafraîchi à la fin de chaque import. Journal en base : table `import_runs` (fermée aux rôles API), lue par `import_status()` (admin seulement) ; `GET /admin/import/status`.

## Hors périmètre
Résultats passés par mois/année, joueurs inscrits, grilles et classements, autres fédérations (FIDE, étranger).

## Limites connues
- Si la FFE change la structure de ses pages, l'import s'arrête avec une erreur claire et ne modifie rien.
- Robots.txt et conditions d'usage de la FFE non vérifiés ; l'import hebdomadaire reste léger (quelques centaines de pages).

- Le secret d'import (`IMPORT_TOKEN`, secret du Worker `tournoyons-api`) n'existe en base que sous forme d'empreinte SHA-256 (`import_tokens`). Pour le changer : générer un nouveau secret, ajouter son empreinte, mettre à jour le secret Cloudflare, supprimer l'ancienne empreinte.
- Les tournois importés sont créés au nom du plus ancien admin actif.
