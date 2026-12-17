-- Appliquée sur le projet « Tournoyons » (osxmohxirtqlbwuixoos).
-- Les rôles API n'avaient aucun SELECT/INSERT mais REFERENCES/TRIGGER/TRUNCATE : on repart de zéro (moindre privilège).
revoke all on public.events from anon, authenticated, service_role;

-- Lecture publique (la RLS limite aux événements publiés ou propres à l'utilisateur)
grant select on public.events to anon, authenticated;
-- Création réservée aux utilisateurs connectés (la RLS impose pending + created_by = auth.uid())
grant insert on public.events to authenticated;
-- Modération future (étape 4)
grant select, insert, update, delete on public.events to service_role;
