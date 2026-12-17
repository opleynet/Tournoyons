# Tournoyons

Covoiturage, logement partagé, forum et matériel d'occasion autour des événements de loisirs et de sport — échecs en premier.

## Méthode (chaque étape)
1. `docs/specs/EX-spec.md` — cahier de spécifications
2. `docs/tests/EX-cahier-de-tests.md` — cahier de tests (chaque test a un ID)
3. Tests écrits en premier (rouge) → code minimal (vert) → refactor

## Étape 1 (livrée)
```bash
cd apps/api && npm install
npm test            # 44 tests unitaires/API
npm run typecheck
supabase test db    # T60–T63 (RLS), nécessite `supabase start`
```
