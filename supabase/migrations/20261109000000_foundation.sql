-- =============================================================================
-- Quick Change: Stage 1 foundation schema
-- -----------------------------------------------------------------------------
-- Covers: profiles + roles, Manage Lists (generic list_entries), costumes,
-- pieces, sizes, measurements, polymorphic photos, dancers/classes,
-- check-out/check-in, full-text search document, activity log triggers, and
-- Row Level Security on every table.
--
-- Conventions
--   * Every table has created_at / updated_at / created_by / updated_by,
--     maintained by public.set_audit_fields().
--   * Records reference list entries by id, so renaming a list entry updates
--     it everywhere. Archiving hides an entry from pickers only.
--   * Permanent deletes of records and list entries are admin-only (RLS).
--     Foreign keys to list_entries are ON DELETE RESTRICT, so deleting an
--     entry that is in use is blocked by the database.
--   * Every core table has an activity trigger writing to activity_log with
--     before/after snapshots of the changed fields.
-- =============================================================================

create extension if not exists pg_trgm with schema extensions;

-- -----------------------------------------------------------------------------
-- Enums
-- -----------------------------------------------------------------------------
create type public.app_role as enum ('admin', 'team_member');
create type public.theme_pref as enum ('system', 'dark', 'light');

create type public.list_type as enum (
  'category',
  'style',
  'tag',
  'character',
  'item',        -- piece types: tutu, bodice, headpiece...
  'color',
  'material',
  'size',        -- size labels, child to adult, reorderable
  'size_field',  -- measurement definitions: chest, waist, hips...
  'location',    -- storage: bin, rack...
  'condition'
);

create type public.photo_owner as enum ('costume', 'piece', 'list_entry');
create type public.recipient_type as enum ('dancer', 'class');
create type public.costume_status as enum ('available', 'partially_checked_out', 'checked_out');

create type public.activity_action as enum (
  'create', 'update', 'delete', 'archive', 'unarchive',
  'check_out', 'check_in', 'photo_upload', 'login'
);

-- -----------------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  email       text not null default '',
  role        public.app_role not null default 'team_member',
  theme       public.theme_pref not null default 'system',
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references auth.users (id) on delete set null,
  updated_by  uuid references auth.users (id) on delete set null
);
comment on table public.profiles is 'App user profile, role, theme preference, active flag. Created automatically for each auth user.';

-- -----------------------------------------------------------------------------
-- Role helpers (security definer so policies can call them without recursion)
-- -----------------------------------------------------------------------------
create or replace function public.is_active_user()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.active
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.active and p.role = 'admin'
  );
$$;

-- -----------------------------------------------------------------------------
-- Audit fields trigger: timestamps + created_by/updated_by
-- -----------------------------------------------------------------------------
create or replace function public.set_audit_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := coalesce(new.created_at, now());
    new.updated_at := new.created_at;
    new.created_by := coalesce((select auth.uid()), new.created_by);
    new.updated_by := coalesce((select auth.uid()), new.updated_by, new.created_by);
  else
    new.created_at := old.created_at;
    new.created_by := old.created_by;
    new.updated_at := now();
    new.updated_by := coalesce((select auth.uid()), new.updated_by);
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Manage Lists: one generic table, one list per list_type
-- -----------------------------------------------------------------------------
create table public.list_entries (
  id          uuid primary key default gen_random_uuid(),
  list_type   public.list_type not null,
  name        text not null check (length(btrim(name)) > 0),
  sort_order  integer not null default 0,
  archived    boolean not null default false,
  swatch_hex  text check (swatch_hex is null or swatch_hex ~ '^#[0-9A-Fa-f]{6}$'), -- colors
  unit        text,            -- size fields, e.g. 'in' or 'cm'
  photo_path  text,            -- reserved for Stage 2 material/color libraries
  metadata    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references auth.users (id) on delete set null,
  updated_by  uuid references auth.users (id) on delete set null
);
create unique index list_entries_type_name_key on public.list_entries (list_type, lower(name));
create index list_entries_type_order_idx on public.list_entries (list_type, archived, sort_order);
comment on table public.list_entries is 'All editable reference lists (Manage Lists). Records reference ids, never text.';

-- Guard: a column that references list_entries must point at the right list.
create or replace function public.assert_list_type(entry_id uuid, expected public.list_type)
returns void
language plpgsql stable
set search_path = ''
as $$
declare
  actual public.list_type;
begin
  if entry_id is null then
    return;
  end if;
  select le.list_type into actual from public.list_entries le where le.id = entry_id;
  if actual is distinct from expected then
    raise exception 'List entry % is not a % (found %)', entry_id, expected, coalesce(actual::text, 'nothing')
      using errcode = '23514';
  end if;
end;
$$;

-- Default sort_order: append to the end of the list.
create or replace function public.list_entries_default_order()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.sort_order is null or new.sort_order = 0 then
    select coalesce(max(sort_order), 0) + 10 into new.sort_order
    from public.list_entries where list_type = new.list_type;
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Costumes
-- -----------------------------------------------------------------------------
create table public.costumes (
  id            uuid primary key default gen_random_uuid(),
  title         text not null check (length(btrim(title)) > 0),
  character_id  uuid references public.list_entries (id) on delete restrict,
  category_id   uuid references public.list_entries (id) on delete restrict,
  style_id      uuid references public.list_entries (id) on delete restrict,
  location_id   uuid references public.list_entries (id) on delete restrict,
  condition_id  uuid references public.list_entries (id) on delete restrict,
  show_name     text,
  show_year     integer check (show_year is null or show_year between 1900 and 2200),
  cost          numeric(10, 2) check (cost is null or cost >= 0),
  notes         text,
  archived      boolean not null default false,
  template_id   uuid,         -- reserved for Stage 2 costume templates
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid references auth.users (id) on delete set null,
  updated_by    uuid references auth.users (id) on delete set null
);
create index costumes_category_idx on public.costumes (category_id);
create index costumes_style_idx on public.costumes (style_id);
create index costumes_character_idx on public.costumes (character_id);
create index costumes_location_idx on public.costumes (location_id);
create index costumes_show_idx on public.costumes (show_name, show_year);
create index costumes_updated_idx on public.costumes (updated_at desc);
create index costumes_title_trgm_idx on public.costumes using gin (title extensions.gin_trgm_ops);

create or replace function public.costumes_check_lists()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform public.assert_list_type(new.character_id, 'character');
  perform public.assert_list_type(new.category_id, 'category');
  perform public.assert_list_type(new.style_id, 'style');
  perform public.assert_list_type(new.location_id, 'location');
  perform public.assert_list_type(new.condition_id, 'condition');
  return new;
end; $$;

create table public.costume_tags (
  costume_id  uuid not null references public.costumes (id) on delete cascade,
  tag_id      uuid not null references public.list_entries (id) on delete restrict,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references auth.users (id) on delete set null,
  updated_by  uuid references auth.users (id) on delete set null,
  primary key (costume_id, tag_id)
);
create index costume_tags_tag_idx on public.costume_tags (tag_id);

create or replace function public.costume_tags_check_lists()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform public.assert_list_type(new.tag_id, 'tag');
  return new;
end; $$;

-- -----------------------------------------------------------------------------
-- Costume pieces, colors, materials, sizes, measurements
-- -----------------------------------------------------------------------------
create table public.costume_pieces (
  id          uuid primary key default gen_random_uuid(),
  costume_id  uuid not null references public.costumes (id) on delete cascade,
  item_id     uuid not null references public.list_entries (id) on delete restrict,
  notes       text,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references auth.users (id) on delete set null,
  updated_by  uuid references auth.users (id) on delete set null
);
create index costume_pieces_costume_idx on public.costume_pieces (costume_id, sort_order);
create index costume_pieces_item_idx on public.costume_pieces (item_id);

create or replace function public.costume_pieces_check_lists()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform public.assert_list_type(new.item_id, 'item');
  return new;
end; $$;

create table public.piece_colors (
  piece_id    uuid not null references public.costume_pieces (id) on delete cascade,
  color_id    uuid not null references public.list_entries (id) on delete restrict,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references auth.users (id) on delete set null,
  updated_by  uuid references auth.users (id) on delete set null,
  primary key (piece_id, color_id)
);
create index piece_colors_color_idx on public.piece_colors (color_id);

create or replace function public.piece_colors_check_lists()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform public.assert_list_type(new.color_id, 'color');
  return new;
end; $$;

create table public.piece_materials (
  piece_id     uuid not null references public.costume_pieces (id) on delete cascade,
  material_id  uuid not null references public.list_entries (id) on delete restrict,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null,
  updated_by   uuid references auth.users (id) on delete set null,
  primary key (piece_id, material_id)
);
create index piece_materials_material_idx on public.piece_materials (material_id);

create or replace function public.piece_materials_check_lists()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform public.assert_list_type(new.material_id, 'material');
  return new;
end; $$;

create table public.piece_sizes (
  id          uuid primary key default gen_random_uuid(),
  piece_id    uuid not null references public.costume_pieces (id) on delete cascade,
  size_id     uuid not null references public.list_entries (id) on delete restrict,
  quantity    integer not null default 0 check (quantity >= 0),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references auth.users (id) on delete set null,
  updated_by  uuid references auth.users (id) on delete set null,
  unique (piece_id, size_id)
);
create index piece_sizes_size_idx on public.piece_sizes (size_id);

create or replace function public.piece_sizes_check_lists()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform public.assert_list_type(new.size_id, 'size');
  return new;
end; $$;

create table public.piece_size_measurements (
  id             uuid primary key default gen_random_uuid(),
  piece_size_id  uuid not null references public.piece_sizes (id) on delete cascade,
  size_field_id  uuid not null references public.list_entries (id) on delete restrict,
  value          text not null,   -- free text, e.g. '24' or '24-26'; unit lives on the size field
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid references auth.users (id) on delete set null,
  updated_by     uuid references auth.users (id) on delete set null,
  unique (piece_size_id, size_field_id)
);
create index piece_size_measurements_field_idx on public.piece_size_measurements (size_field_id);

create or replace function public.piece_size_measurements_check_lists()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform public.assert_list_type(new.size_field_id, 'size_field');
  return new;
end; $$;

-- -----------------------------------------------------------------------------
-- Photos (polymorphic: costumes, pieces, and later list entries / materials)
-- -----------------------------------------------------------------------------
create table public.photos (
  id            uuid primary key default gen_random_uuid(),
  owner_type    public.photo_owner not null,
  owner_id      uuid not null,
  storage_path  text not null unique,   -- path inside the 'photos' storage bucket
  is_cover      boolean not null default false,
  sort_order    integer not null default 0,
  width         integer,
  height        integer,
  caption       text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid references auth.users (id) on delete set null,
  updated_by    uuid references auth.users (id) on delete set null
);
create index photos_owner_idx on public.photos (owner_type, owner_id, sort_order);
create unique index photos_one_cover_per_owner on public.photos (owner_type, owner_id) where is_cover;

-- Polymorphic owners cannot use FKs, so remove photo rows when the owner goes.
-- (Storage objects are removed by the app; orphan sweep can be added later.)
create or replace function public.delete_owned_photos()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.photos where owner_type = tg_argv[0]::public.photo_owner and owner_id = old.id;
  return old;
end; $$;

-- -----------------------------------------------------------------------------
-- Dancers and classes
-- -----------------------------------------------------------------------------
create table public.dancers (
  id             uuid primary key default gen_random_uuid(),
  full_name      text not null check (length(btrim(full_name)) > 0),
  contact_name   text,   -- parent / guardian
  contact_phone  text,
  contact_email  text,
  notes          text,
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid references auth.users (id) on delete set null,
  updated_by     uuid references auth.users (id) on delete set null
);
create index dancers_name_idx on public.dancers (lower(full_name));

create table public.classes (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(btrim(name)) > 0),
  season      text,   -- e.g. '2026-2027' or 'Spring 2027'
  notes       text,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references auth.users (id) on delete set null,
  updated_by  uuid references auth.users (id) on delete set null
);
create index classes_name_idx on public.classes (lower(name));

create table public.class_members (
  class_id    uuid not null references public.classes (id) on delete cascade,
  dancer_id   uuid not null references public.dancers (id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references auth.users (id) on delete set null,
  updated_by  uuid references auth.users (id) on delete set null,
  primary key (class_id, dancer_id)
);
create index class_members_dancer_idx on public.class_members (dancer_id);

-- -----------------------------------------------------------------------------
-- Check-out / check-in
--   checkouts       one transaction to a dancer or a class
--   checkout_items  each costume / piece / size / quantity going out,
--                   optionally assigned to a dancer within a class checkout
--   checkin_events  each return (partial returns = several events per item)
-- -----------------------------------------------------------------------------
create table public.checkouts (
  id                    uuid primary key default gen_random_uuid(),
  recipient_type        public.recipient_type not null,
  dancer_id             uuid references public.dancers (id) on delete restrict,
  class_id              uuid references public.classes (id) on delete restrict,
  event_name            text,     -- show or event
  date_out              date not null default current_date,
  expected_return_date  date,
  notes                 text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  created_by            uuid references auth.users (id) on delete set null,
  updated_by            uuid references auth.users (id) on delete set null,
  constraint checkouts_recipient_check check (
    (recipient_type = 'dancer' and dancer_id is not null and class_id is null) or
    (recipient_type = 'class'  and class_id  is not null and dancer_id is null)
  )
);
create index checkouts_dancer_idx on public.checkouts (dancer_id);
create index checkouts_class_idx on public.checkouts (class_id);
create index checkouts_event_idx on public.checkouts (event_name);
create index checkouts_date_idx on public.checkouts (date_out desc);

create table public.checkout_items (
  id                  uuid primary key default gen_random_uuid(),
  checkout_id         uuid not null references public.checkouts (id) on delete cascade,
  costume_id          uuid not null references public.costumes (id) on delete restrict,
  piece_id            uuid references public.costume_pieces (id) on delete restrict, -- null = whole costume
  size_id             uuid references public.list_entries (id) on delete restrict,
  quantity            integer not null default 1 check (quantity > 0),
  quantity_returned   integer not null default 0 check (quantity_returned >= 0),
  assigned_dancer_id  uuid references public.dancers (id) on delete set null,
  condition_out_id    uuid references public.list_entries (id) on delete restrict,
  notes               text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references auth.users (id) on delete set null,
  updated_by          uuid references auth.users (id) on delete set null,
  constraint checkout_items_returned_le_out check (quantity_returned <= quantity)
);
create index checkout_items_checkout_idx on public.checkout_items (checkout_id);
create index checkout_items_costume_idx on public.checkout_items (costume_id);
create index checkout_items_piece_idx on public.checkout_items (piece_id);
create index checkout_items_open_idx on public.checkout_items (costume_id) where quantity_returned < quantity;
create index checkout_items_assigned_idx on public.checkout_items (assigned_dancer_id);

create or replace function public.checkout_items_check()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform public.assert_list_type(new.size_id, 'size');
  perform public.assert_list_type(new.condition_out_id, 'condition');
  if new.piece_id is not null and not exists (
    select 1 from public.costume_pieces p where p.id = new.piece_id and p.costume_id = new.costume_id
  ) then
    raise exception 'Piece % does not belong to costume %', new.piece_id, new.costume_id using errcode = '23514';
  end if;
  return new;
end; $$;

create table public.checkin_events (
  id                 uuid primary key default gen_random_uuid(),
  checkout_item_id   uuid not null references public.checkout_items (id) on delete cascade,
  quantity           integer not null check (quantity > 0),
  date_returned      date not null default current_date,
  condition_in_id    uuid references public.list_entries (id) on delete restrict,
  notes              text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid references auth.users (id) on delete set null,
  updated_by         uuid references auth.users (id) on delete set null
);
create index checkin_events_item_idx on public.checkin_events (checkout_item_id);

create or replace function public.checkin_events_check()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform public.assert_list_type(new.condition_in_id, 'condition');
  return new;
end; $$;

-- Keep checkout_items.quantity_returned in sync with check-in events.
-- The CHECK constraint on checkout_items rejects returning more than went out.
create or replace function public.sync_quantity_returned()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  item_id uuid := coalesce(new.checkout_item_id, old.checkout_item_id);
begin
  update public.checkout_items ci
     set quantity_returned = coalesce((select sum(e.quantity) from public.checkin_events e where e.checkout_item_id = item_id), 0)
   where ci.id = item_id;
  if tg_op = 'UPDATE' and old.checkout_item_id is distinct from new.checkout_item_id then
    update public.checkout_items ci
       set quantity_returned = coalesce((select sum(e.quantity) from public.checkin_events e where e.checkout_item_id = old.checkout_item_id), 0)
     where ci.id = old.checkout_item_id;
  end if;
  return null;
end; $$;

-- -----------------------------------------------------------------------------
-- Derived costume status + quantities (security_invoker so RLS applies)
-- -----------------------------------------------------------------------------
create or replace view public.costume_stock
with (security_invoker = true) as
select
  c.id as costume_id,
  coalesce(q.total_quantity, 0)::integer as total_quantity,
  coalesce(o.out_quantity, 0)::integer as out_quantity,
  coalesce(o.whole_out, false) as whole_costume_out,
  case
    when coalesce(o.whole_out, false) then 'checked_out'::public.costume_status
    when coalesce(q.total_quantity, 0) > 0 and coalesce(o.out_quantity, 0) >= q.total_quantity then 'checked_out'::public.costume_status
    when coalesce(o.out_quantity, 0) > 0 then 'partially_checked_out'::public.costume_status
    else 'available'::public.costume_status
  end as status
from public.costumes c
left join lateral (
  select sum(ps.quantity) as total_quantity
  from public.costume_pieces p
  join public.piece_sizes ps on ps.piece_id = p.id
  where p.costume_id = c.id
) q on true
left join lateral (
  select
    sum(ci.quantity - ci.quantity_returned) filter (where ci.piece_id is not null) as out_quantity,
    bool_or(ci.piece_id is null) as whole_out
  from public.checkout_items ci
  where ci.costume_id = c.id and ci.quantity_returned < ci.quantity
) o on true;
comment on view public.costume_stock is 'Per-costume total quantity, quantity out, and derived status (Available / Partially Checked Out / Checked Out).';

-- -----------------------------------------------------------------------------
-- Full-text search: one document per costume, covering costume + piece text
-- and every referenced list value. Maintained by triggers.
-- -----------------------------------------------------------------------------
create table public.costume_search (
  costume_id  uuid primary key references public.costumes (id) on delete cascade,
  document    tsvector not null,
  updated_at  timestamptz not null default now()
);
create index costume_search_document_idx on public.costume_search using gin (document);

create or replace function public.costume_search_document(cid uuid)
returns tsvector
language sql stable security definer
set search_path = ''
as $$
  select
    setweight(to_tsvector('simple', coalesce(c.title, '')), 'A') ||
    setweight(to_tsvector('simple', concat_ws(' ',
      ch.name, cat.name, sty.name, loc.name, cond.name, c.show_name, c.show_year::text,
      (select string_agg(t.name, ' ') from public.costume_tags ct join public.list_entries t on t.id = ct.tag_id where ct.costume_id = c.id)
    )), 'B') ||
    setweight(to_tsvector('simple', coalesce((
      select string_agg(concat_ws(' ',
        it.name, p.notes,
        (select string_agg(col.name, ' ') from public.piece_colors pc join public.list_entries col on col.id = pc.color_id where pc.piece_id = p.id),
        (select string_agg(m.name, ' ') from public.piece_materials pm join public.list_entries m on m.id = pm.material_id where pm.piece_id = p.id),
        (select string_agg(sz.name, ' ') from public.piece_sizes ps join public.list_entries sz on sz.id = ps.size_id where ps.piece_id = p.id)
      ), ' ')
      from public.costume_pieces p
      join public.list_entries it on it.id = p.item_id
      where p.costume_id = c.id
    ), '')), 'C') ||
    setweight(to_tsvector('simple', coalesce(c.notes, '')), 'D')
  from public.costumes c
  left join public.list_entries ch   on ch.id = c.character_id
  left join public.list_entries cat  on cat.id = c.category_id
  left join public.list_entries sty  on sty.id = c.style_id
  left join public.list_entries loc  on loc.id = c.location_id
  left join public.list_entries cond on cond.id = c.condition_id
  where c.id = cid;
$$;

create or replace function public.refresh_costume_search(cid uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if cid is null or not exists (select 1 from public.costumes where id = cid) then
    return;
  end if;
  insert into public.costume_search (costume_id, document, updated_at)
  values (cid, public.costume_search_document(cid), now())
  on conflict (costume_id) do update set document = excluded.document, updated_at = excluded.updated_at;
end;
$$;

-- Trigger function: figure out which costume(s) a change touches.
create or replace function public.on_search_source_change()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  rows jsonb[] := array_remove(array[
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end
  ], null);
  rec jsonb;
  cid uuid;
begin
  foreach rec in array rows loop
    if tg_table_name = 'costumes' then
      cid := case when tg_op = 'DELETE' then null else (rec->>'id')::uuid end;
    elsif tg_table_name in ('costume_tags', 'costume_pieces') then
      cid := (rec->>'costume_id')::uuid;
    else
      select p.costume_id into cid from public.costume_pieces p where p.id = (rec->>'piece_id')::uuid;
    end if;
    perform public.refresh_costume_search(cid);
  end loop;
  return null;
end;
$$;

-- Renaming a list entry refreshes every costume that uses it.
create or replace function public.on_list_entry_rename()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  r record;
begin
  for r in
    select c.id as cid from public.costumes c
      where new.id in (c.character_id, c.category_id, c.style_id, c.location_id, c.condition_id)
    union select ct.costume_id from public.costume_tags ct where ct.tag_id = new.id
    union select p.costume_id from public.costume_pieces p where p.item_id = new.id
    union select p.costume_id from public.piece_colors pc join public.costume_pieces p on p.id = pc.piece_id where pc.color_id = new.id
    union select p.costume_id from public.piece_materials pm join public.costume_pieces p on p.id = pm.piece_id where pm.material_id = new.id
    union select p.costume_id from public.piece_sizes ps join public.costume_pieces p on p.id = ps.piece_id where ps.size_id = new.id
  loop
    perform public.refresh_costume_search(r.cid);
  end loop;
  return null;
end;
$$;

-- -----------------------------------------------------------------------------
-- Activity log
-- -----------------------------------------------------------------------------
create table public.activity_log (
  id           bigint generated always as identity primary key,
  occurred_at  timestamptz not null default now(),
  user_id      uuid references auth.users (id) on delete set null,
  user_name    text,                 -- snapshot so the feed survives user removal
  action       public.activity_action not null,
  entity_type  text not null,        -- table name, e.g. 'costumes'
  entity_id    text,                 -- id of the row (or parent id for join rows)
  entity_name  text,                 -- human label at the time of the event
  before       jsonb,                -- changed fields only (full row on delete)
  after        jsonb,                -- changed fields only (full row on create)
  metadata     jsonb not null default '{}'::jsonb
);
create index activity_log_occurred_idx on public.activity_log (occurred_at desc);
create index activity_log_user_idx on public.activity_log (user_id, occurred_at desc);
create index activity_log_entity_idx on public.activity_log (entity_type, entity_id, occurred_at desc);
create index activity_log_action_idx on public.activity_log (action, occurred_at desc);
comment on table public.activity_log is 'Append-only audit feed. Written only by triggers and log_login(); readable by admins.';

-- Fields never worth showing in a diff.
create or replace function public.activity_ignored_keys()
returns text[] language sql immutable as $$
  select array['updated_at', 'updated_by', 'created_at', 'created_by', 'quantity_returned'];
$$;

-- Resolve a human label for a row.
create or replace function public.activity_entity_name(tbl text, rec jsonb)
returns text
language plpgsql stable security definer
set search_path = ''
as $$
declare
  label text;
begin
  case tbl
    when 'costumes' then label := rec->>'title';
    when 'list_entries' then label := (rec->>'list_type') || ': ' || (rec->>'name');
    when 'profiles' then label := coalesce(nullif(rec->>'full_name', ''), rec->>'email');
    when 'dancers' then label := rec->>'full_name';
    when 'classes' then label := rec->>'name';
    when 'costume_pieces' then
      select c.title || ' / ' || le.name into label
      from public.costumes c, public.list_entries le
      where c.id = (rec->>'costume_id')::uuid and le.id = (rec->>'item_id')::uuid;
    when 'costume_tags' then
      select c.title || ' · tag: ' || le.name into label
      from public.costumes c, public.list_entries le
      where c.id = (rec->>'costume_id')::uuid and le.id = (rec->>'tag_id')::uuid;
    when 'piece_colors', 'piece_materials', 'piece_sizes' then
      select c.title || ' / ' || it.name || ' · ' || le.name into label
      from public.costume_pieces p
      join public.costumes c on c.id = p.costume_id
      join public.list_entries it on it.id = p.item_id
      join public.list_entries le on le.id = coalesce((rec->>'color_id')::uuid, (rec->>'material_id')::uuid, (rec->>'size_id')::uuid)
      where p.id = (rec->>'piece_id')::uuid;
    when 'piece_size_measurements' then
      select c.title || ' / ' || it.name || ' · ' || sz.name || ' · ' || f.name into label
      from public.piece_sizes ps
      join public.costume_pieces p on p.id = ps.piece_id
      join public.costumes c on c.id = p.costume_id
      join public.list_entries it on it.id = p.item_id
      join public.list_entries sz on sz.id = ps.size_id
      join public.list_entries f on f.id = (rec->>'size_field_id')::uuid
      where ps.id = (rec->>'piece_size_id')::uuid;
    when 'class_members' then
      select cl.name || ' · ' || d.full_name into label
      from public.classes cl, public.dancers d
      where cl.id = (rec->>'class_id')::uuid and d.id = (rec->>'dancer_id')::uuid;
    when 'photos' then label := (rec->>'owner_type') || ' photo';
    when 'checkouts' then
      select coalesce(d.full_name, cl.name) || coalesce(' (' || (rec->>'event_name') || ')', '') into label
      from (select 1) one
      left join public.dancers d on d.id = (rec->>'dancer_id')::uuid
      left join public.classes cl on cl.id = (rec->>'class_id')::uuid;
    when 'checkout_items', 'checkin_events' then
      select c.title || coalesce(' / ' || it.name, '') || coalesce(' / ' || sz.name, '') into label
      from public.checkout_items ci
      join public.costumes c on c.id = ci.costume_id
      left join public.costume_pieces p on p.id = ci.piece_id
      left join public.list_entries it on it.id = p.item_id
      left join public.list_entries sz on sz.id = ci.size_id
      where ci.id = coalesce((rec->>'checkout_item_id')::uuid, (rec->>'id')::uuid);
    else label := null;
  end case;
  return label;
end;
$$;

-- Generic row-change logger.
--   tg_argv[0] (optional): column holding the entity id to log (default 'id').
--                          Join tables log against their parent, e.g. 'costume_id'.
create or replace function public.log_activity()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  id_key     text := coalesce(tg_argv[0], 'id');
  old_row    jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) else null end;
  new_row    jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) else null end;
  rec        jsonb := coalesce(new_row, old_row);
  before_d   jsonb := null;
  after_d    jsonb := null;
  act        public.activity_action;
  actor      uuid;
  actor_name text;
  k          text;
begin
  if tg_op = 'INSERT' then
    act := case tg_table_name
      when 'checkout_items' then 'check_out'
      when 'checkin_events' then 'check_in'
      when 'photos' then 'photo_upload'
      else 'create' end;
    after_d := new_row;
  elsif tg_op = 'DELETE' then
    act := 'delete';
    before_d := old_row;
  else
    before_d := '{}'::jsonb;
    after_d := '{}'::jsonb;
    for k in select jsonb_object_keys(new_row) loop
      if k = any (public.activity_ignored_keys()) then
        continue;
      end if;
      if (old_row->k) is distinct from (new_row->k) then
        before_d := before_d || jsonb_build_object(k, old_row->k);
        after_d  := after_d  || jsonb_build_object(k, new_row->k);
      end if;
    end loop;
    if after_d = '{}'::jsonb then
      return null;   -- nothing meaningful changed
    end if;
    act := case
      when (after_d ? 'archived') and (after_d->>'archived')::boolean then 'archive'
      when (after_d ? 'archived') and not (after_d->>'archived')::boolean then 'unarchive'
      else 'update' end;
  end if;

  actor := coalesce((select auth.uid()), nullif(rec->>'updated_by', '')::uuid, nullif(rec->>'created_by', '')::uuid);
  select coalesce(nullif(p.full_name, ''), p.email) into actor_name from public.profiles p where p.id = actor;

  insert into public.activity_log (user_id, user_name, action, entity_type, entity_id, entity_name, before, after)
  values (
    actor, actor_name, act, tg_table_name,
    rec->>id_key,
    public.activity_entity_name(tg_table_name, rec),
    before_d, after_d
  );
  return null;
end;
$$;

-- Login events are recorded by the app right after a successful sign-in.
create or replace function public.log_login()
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  nm text;
begin
  if uid is null then
    return;
  end if;
  select coalesce(nullif(full_name, ''), email) into nm from public.profiles where id = uid;
  insert into public.activity_log (user_id, user_name, action, entity_type, entity_id, entity_name)
  values (uid, nm, 'login', 'profiles', uid::text, nm);
end;
$$;

-- -----------------------------------------------------------------------------
-- New auth user -> profile. The very first user becomes admin (bootstrap).
-- Admin-created users pass full_name / role / created_by in user metadata.
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  first_user boolean := not exists (select 1 from public.profiles);
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, full_name, email, role, created_by, updated_by)
  values (
    new.id,
    coalesce(meta->>'full_name', ''),
    coalesce(new.email, ''),
    case
      when first_user then 'admin'::public.app_role
      when meta->>'role' = 'admin' then 'admin'::public.app_role
      else 'team_member'::public.app_role
    end,
    nullif(meta->>'created_by', '')::uuid,
    nullif(meta->>'created_by', '')::uuid
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep profiles.email in sync when an auth email changes.
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- Non-admins may only change their own name and theme.
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Requests without a user (service role, SQL editor, auth triggers) are trusted.
  if (select auth.uid()) is null or public.is_admin() then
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

-- -----------------------------------------------------------------------------
-- Wire up triggers
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  -- audit fields on every table
  foreach t in array array[
    'profiles', 'list_entries', 'costumes', 'costume_tags', 'costume_pieces', 'piece_colors',
    'piece_materials', 'piece_sizes', 'piece_size_measurements', 'photos', 'dancers', 'classes',
    'class_members', 'checkouts', 'checkout_items', 'checkin_events'
  ] loop
    execute format('create trigger set_audit_fields before insert or update on public.%I for each row execute function public.set_audit_fields()', t);
  end loop;

  -- activity log: tables logged against their own id
  foreach t in array array[
    'profiles', 'list_entries', 'costumes', 'costume_pieces', 'piece_sizes', 'piece_size_measurements',
    'photos', 'dancers', 'classes', 'checkouts', 'checkout_items', 'checkin_events'
  ] loop
    execute format('create trigger log_activity after insert or update or delete on public.%I for each row execute function public.log_activity()', t);
  end loop;
end $$;

-- activity log: join tables logged against their parent
create trigger log_activity after insert or update or delete on public.costume_tags
  for each row execute function public.log_activity('costume_id');
create trigger log_activity after insert or update or delete on public.piece_colors
  for each row execute function public.log_activity('piece_id');
create trigger log_activity after insert or update or delete on public.piece_materials
  for each row execute function public.log_activity('piece_id');
create trigger log_activity after insert or update or delete on public.class_members
  for each row execute function public.log_activity('class_id');

-- list type guards
create trigger check_lists before insert or update on public.costumes
  for each row execute function public.costumes_check_lists();
create trigger check_lists before insert or update on public.costume_tags
  for each row execute function public.costume_tags_check_lists();
create trigger check_lists before insert or update on public.costume_pieces
  for each row execute function public.costume_pieces_check_lists();
create trigger check_lists before insert or update on public.piece_colors
  for each row execute function public.piece_colors_check_lists();
create trigger check_lists before insert or update on public.piece_materials
  for each row execute function public.piece_materials_check_lists();
create trigger check_lists before insert or update on public.piece_sizes
  for each row execute function public.piece_sizes_check_lists();
create trigger check_lists before insert or update on public.piece_size_measurements
  for each row execute function public.piece_size_measurements_check_lists();
create trigger check_lists before insert or update on public.checkout_items
  for each row execute function public.checkout_items_check();
create trigger check_lists before insert or update on public.checkin_events
  for each row execute function public.checkin_events_check();

create trigger list_entries_default_order before insert on public.list_entries
  for each row execute function public.list_entries_default_order();

create trigger protect_profile_fields before update on public.profiles
  for each row execute function public.protect_profile_fields();

create trigger sync_quantity_returned after insert or update or delete on public.checkin_events
  for each row execute function public.sync_quantity_returned();

-- photo cleanup
create trigger delete_owned_photos after delete on public.costumes
  for each row execute function public.delete_owned_photos('costume');
create trigger delete_owned_photos after delete on public.costume_pieces
  for each row execute function public.delete_owned_photos('piece');
create trigger delete_owned_photos after delete on public.list_entries
  for each row execute function public.delete_owned_photos('list_entry');

-- search document maintenance
create trigger refresh_search after insert or update on public.costumes
  for each row execute function public.on_search_source_change();
create trigger refresh_search after insert or update or delete on public.costume_tags
  for each row execute function public.on_search_source_change();
create trigger refresh_search after insert or update or delete on public.costume_pieces
  for each row execute function public.on_search_source_change();
create trigger refresh_search after insert or update or delete on public.piece_colors
  for each row execute function public.on_search_source_change();
create trigger refresh_search after insert or update or delete on public.piece_materials
  for each row execute function public.on_search_source_change();
create trigger refresh_search after insert or update or delete on public.piece_sizes
  for each row execute function public.on_search_source_change();
create trigger refresh_search_on_rename after update of name on public.list_entries
  for each row when (old.name is distinct from new.name)
  execute function public.on_list_entry_rename();

-- -----------------------------------------------------------------------------
-- Row Level Security
--   Active users (admin or team_member): read, create, update everything.
--   Admins only: permanently delete records & list entries, manage users,
--   read the activity log.
--   Team members may delete "attachments" (tags, colors, materials, size rows,
--   measurements, photos, class memberships, pieces, check-in corrections)
--   so editing a costume works; whole records stay admin-only to delete.
-- -----------------------------------------------------------------------------
alter table public.profiles                enable row level security;
alter table public.list_entries            enable row level security;
alter table public.costumes                enable row level security;
alter table public.costume_tags            enable row level security;
alter table public.costume_pieces          enable row level security;
alter table public.piece_colors            enable row level security;
alter table public.piece_materials         enable row level security;
alter table public.piece_sizes             enable row level security;
alter table public.piece_size_measurements enable row level security;
alter table public.photos                  enable row level security;
alter table public.dancers                 enable row level security;
alter table public.classes                 enable row level security;
alter table public.class_members           enable row level security;
alter table public.checkouts               enable row level security;
alter table public.checkout_items          enable row level security;
alter table public.checkin_events          enable row level security;
alter table public.costume_search          enable row level security;
alter table public.activity_log            enable row level security;

-- profiles
create policy "profiles: active users read" on public.profiles
  for select to authenticated using ((select public.is_active_user()) or id = (select auth.uid()));
create policy "profiles: update self or admin" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()))
  with check (id = (select auth.uid()) or (select public.is_admin()));
-- inserts come from the auth trigger; deletes go through the admin API (service role)

-- standard records: active users read/create/update, admins delete
do $$
declare
  t text;
begin
  foreach t in array array['list_entries', 'costumes', 'dancers', 'classes', 'checkouts', 'checkout_items'] loop
    execute format('create policy "%1$s: active users read" on public.%1$I for select to authenticated using ((select public.is_active_user()))', t);
    execute format('create policy "%1$s: active users insert" on public.%1$I for insert to authenticated with check ((select public.is_active_user()))', t);
    execute format('create policy "%1$s: active users update" on public.%1$I for update to authenticated using ((select public.is_active_user())) with check ((select public.is_active_user()))', t);
    execute format('create policy "%1$s: admins delete" on public.%1$I for delete to authenticated using ((select public.is_admin()))', t);
  end loop;

  -- attachments: active users full access
  foreach t in array array[
    'costume_tags', 'costume_pieces', 'piece_colors', 'piece_materials', 'piece_sizes',
    'piece_size_measurements', 'photos', 'class_members', 'checkin_events'
  ] loop
    execute format('create policy "%1$s: active users read" on public.%1$I for select to authenticated using ((select public.is_active_user()))', t);
    execute format('create policy "%1$s: active users insert" on public.%1$I for insert to authenticated with check ((select public.is_active_user()))', t);
    execute format('create policy "%1$s: active users update" on public.%1$I for update to authenticated using ((select public.is_active_user())) with check ((select public.is_active_user()))', t);
    execute format('create policy "%1$s: active users delete" on public.%1$I for delete to authenticated using ((select public.is_active_user()))', t);
  end loop;
end $$;

create policy "costume_search: active users read" on public.costume_search
  for select to authenticated using ((select public.is_active_user()));

create policy "activity_log: admins read" on public.activity_log
  for select to authenticated using ((select public.is_admin()));

-- Lock down direct writes to derived/append-only tables.
revoke insert, update, delete on public.activity_log from anon, authenticated;
revoke insert, update, delete on public.costume_search from anon, authenticated;

-- Function execution: helpers callable by signed-in users only.
revoke execute on function public.log_login() from public, anon;
grant execute on function public.log_login() to authenticated;
revoke execute on function public.refresh_costume_search(uuid) from public, anon, authenticated;
revoke execute on function public.costume_search_document(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Storage: private 'photos' bucket, readable/writable by active users.
-- Paths: costumes/<costume_id>/<photo_id>.webp, pieces/<piece_id>/<photo_id>.webp
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "photos bucket: active users read" on storage.objects
  for select to authenticated using (bucket_id = 'photos' and (select public.is_active_user()));
create policy "photos bucket: active users upload" on storage.objects
  for insert to authenticated with check (bucket_id = 'photos' and (select public.is_active_user()));
create policy "photos bucket: active users update" on storage.objects
  for update to authenticated using (bucket_id = 'photos' and (select public.is_active_user()));
create policy "photos bucket: active users delete" on storage.objects
  for delete to authenticated using (bucket_id = 'photos' and (select public.is_active_user()));
