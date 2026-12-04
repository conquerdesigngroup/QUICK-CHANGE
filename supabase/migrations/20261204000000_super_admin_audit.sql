-- =============================================================================
-- Super admin + audit log
--   * profiles.is_super_admin: a flag on top of the admin role. Only settable from
--     SQL (service role / SQL editor), never from the app.
--   * The audit log (activity_log) is readable by super admins only.
--   * Other admins can't edit, demote, or deactivate a super admin.
--   * Sign-outs and self-service password changes are logged too.
-- =============================================================================

alter table public.profiles add column if not exists is_super_admin boolean not null default false;
comment on column public.profiles.is_super_admin is 'Super admin: sees the audit log; cannot be changed by other admins. Set from SQL only.';

alter type public.activity_action add value if not exists 'logout';

create or replace function public.is_super_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.active and p.role = 'admin' and p.is_super_admin
  );
$$;
revoke execute on function public.is_super_admin() from public, anon;
grant execute on function public.is_super_admin() to authenticated;

-- Non-admins may only change their own name and theme. Nobody in the app may
-- grant/remove super admin, and only a super admin may change their own record's
-- role, active status, or email.
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  -- Requests without a user (service role, SQL editor, auth triggers) are trusted.
  if uid is null then
    return new;
  end if;
  if new.is_super_admin is distinct from old.is_super_admin then
    raise exception 'Super admin can only be changed by the database owner' using errcode = '42501';
  end if;
  if old.is_super_admin and uid <> old.id and (
       new.role is distinct from old.role
       or new.active is distinct from old.active
       or new.email is distinct from old.email
       or new.full_name is distinct from old.full_name) then
    raise exception 'Only the super admin can change their own account' using errcode = '42501';
  end if;
  if public.is_admin() then
    return new;
  end if;
  if new.role is distinct from old.role
     or new.active is distinct from old.active
     or new.email is distinct from old.email then
    raise exception 'Only admins can change role, active status, or email' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Audit log: super admins only.
alter policy "activity_log: admins read" on public.activity_log
  using ((select public.is_super_admin()));
alter policy "activity_log: admins read" on public.activity_log
  rename to "activity_log: super admins read";
comment on table public.activity_log is 'Append-only audit feed. Written only by triggers and logging RPCs; readable by super admins.';

-- Account events the database can't see on its own (sign-out, own password change).
create or replace function public.log_account_event(kind text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  nm text;
begin
  if uid is null or kind not in ('logout', 'password_change') then
    return;
  end if;
  select coalesce(nullif(full_name, ''), email) into nm from public.profiles where id = uid;
  if kind = 'logout' then
    insert into public.activity_log (user_id, user_name, action, entity_type, entity_id, entity_name)
    values (uid, nm, 'logout', 'profiles', uid::text, nm);
  else
    insert into public.activity_log (user_id, user_name, action, entity_type, entity_id, entity_name, before, after)
    values (uid, nm, 'update', 'profiles', uid::text, nm, '{"password": "(hidden)"}', '{"password": "changed by user"}');
  end if;
end;
$$;
revoke execute on function public.log_account_event(text) from public, anon;
grant execute on function public.log_account_event(text) to authenticated;
