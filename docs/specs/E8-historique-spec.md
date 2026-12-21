# E8 — Menu « Historique » du membre

Menu réservé aux membres connectés et actifs, avec quatre pages (onglets), les plus récentes d'abord, pagination numérotée (20 par page).

- **E8-01 Mes annonces** (`/historique/annonces`) : covoiturages et hébergements que j'ai publiés (en cours, clôturés, passés), avec le tournoi, les dates, le statut.
- **E8-02 Mes candidatures** (`/historique/candidatures`) : mes demandes de place sur des covoiturages, avec le statut (en attente, acceptée, refusée, retirée), ma ville de montée et le lien vers l'annonce.
- **E8-03 Mes réponses** (`/historique/reponses`) : mes réponses publiées sur des annonces, avec un extrait et le lien vers l'annonce.
- **E8-04 Mes trajets passés** (`/historique/trajets`) : annonces de tournois **terminés** (date de fin avant aujourd'hui, heure de Paris) que j'ai publiées, ou sur lesquelles ma candidature a été acceptée ; mon rôle est indiqué (conducteur/hébergeur ou passager).
- **E8-05** Chaque ligne indique le type, la ville, le tournoi, la date et le statut, et renvoie vers l'annonce (`/annonces/:id`) ; une annonce supprimée disparaît de l'historique.
- **E8-06 Confidentialité** : on ne voit que **son propre** historique ; jamais de téléphone ni d'e-mail ; seuls les tournois publiés sont listés.
- **E8-07** Entrée « Historique » dans le menu du haut et dans la barre de navigation mobile (à la place de « Forum » pour un membre connecté). Un visiteur non connecté est renvoyé vers la connexion puis revient sur la page demandée.
- **E8-08** Page vide : message clair et lien vers les tournois. Erreur réseau : message, sans perdre la navigation entre onglets.

API : `GET /me/history/{annonces|candidatures|reponses|trajets}?page=n` → `{ items, page, pageSize, total }`. Un élément : `{ at, listing{id,kind,mode,city,date_from,date_to,seats,status}, event{id,name,city,country,start_date,end_date}, request?{id,status,city}, reply?{id,body}, role? }`.
