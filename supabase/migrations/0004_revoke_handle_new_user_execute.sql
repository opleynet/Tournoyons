-- Fonction de déclenchement : jamais appelable via l'API REST (le trigger n'a pas besoin de ce droit pour s'exécuter)
revoke all on function public.handle_new_user() from public, anon, authenticated;
