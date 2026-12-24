-- handle_new_user only runs from the auth.users trigger; it must not be callable via the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
