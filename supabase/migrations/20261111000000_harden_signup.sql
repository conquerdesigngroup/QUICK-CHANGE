-- Hardening for hosted Supabase, where public email sign-up may be enabled.
--
-- 1. A new account never gets its role from sign-up metadata (whoever signs up
--    controls that). Every account after the first starts as a deactivated
--    team member; the app's Users page (service role) then sets the role and
--    activates it. A self-sign-up therefore sees nothing.
-- 2. Trigger-only functions are no longer callable through the API.

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  first_user boolean := not exists (select 1 from public.profiles);
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, full_name, email, role, active)
  values (
    new.id,
    coalesce(meta->>'full_name', ''),
    coalesce(new.email, ''),
    case when first_user then 'admin'::public.app_role else 'team_member'::public.app_role end,
    first_user
  );
  return new;
end;
$$;

alter function public.activity_ignored_keys() set search_path = '';
alter function public.jsonb_uuid_array(jsonb) set search_path = '';

do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid::regprocedure
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and (p.prorettype = 'trigger'::regtype or p.proname = 'activity_entity_name')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end;
$$;

revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.is_active_user() from public, anon;
revoke execute on function public.log_login() from public, anon;
