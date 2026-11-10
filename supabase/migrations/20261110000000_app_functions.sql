-- =============================================================================
-- Quick Change: functions and views the app screens use
-- -----------------------------------------------------------------------------
--   save_costume / duplicate_costume   one atomic call per costume save
--   create_checkout / check_in         one atomic call per transaction
--   reorder_list_entries               drag/reorder in Manage Lists
--   costume_cards                      one row per costume for the grid + filters
--   piece_size_stock                   quantity on hand / out per piece size
--   checkout_item_details              check-out lines with names resolved
-- All functions are SECURITY INVOKER, so Row Level Security still applies.
-- =============================================================================

alter table public.photos add column if not exists thumb_path text;
comment on column public.photos.thumb_path is 'Small version of the photo for grids (same bucket).';

-- Reordering is not worth an activity entry.
create or replace function public.activity_ignored_keys()
returns text[] language sql immutable as $$
  select array['updated_at', 'updated_by', 'created_at', 'created_by', 'quantity_returned', 'sort_order'];
$$;

-- -----------------------------------------------------------------------------
-- Small helpers
-- -----------------------------------------------------------------------------
create or replace function public.jsonb_uuid_array(j jsonb)
returns uuid[] language sql immutable as $$
  select coalesce(array_agg(distinct v::uuid), '{}')
  from jsonb_array_elements_text(case when jsonb_typeof(j) = 'array' then j else '[]'::jsonb end) v
  where v <> '';
$$;

create or replace function public.reorder_list_entries(p_ids uuid[])
returns void
language sql
set search_path = ''
as $$
  update public.list_entries le
     set sort_order = o.ord * 10
    from unnest(p_ids) with ordinality as o(id, ord)
   where le.id = o.id and le.sort_order is distinct from o.ord * 10;
$$;

-- -----------------------------------------------------------------------------
-- save_costume: create or update a costume with its tags, pieces, colors,
-- materials, size rows, and measurements. Only real differences are written,
-- so the activity log shows exactly what changed.
--
-- Payload:
-- { "id": uuid?, "title": text, "character_id": uuid?, "category_id": uuid?,
--   "style_id": uuid?, "location_id": uuid?, "condition_id": uuid?,
--   "show_name": text?, "show_year": int?, "cost": numeric?, "notes": text?,
--   "tag_ids": [uuid],
--   "pieces": [ { "id": uuid?, "item_id": uuid, "notes": text?,
--                 "color_ids": [uuid], "material_ids": [uuid],
--                 "sizes": [ { "size_id": uuid, "quantity": int,
--                              "measurements": { "<size_field_id>": "value" } } ] } ] }
-- -----------------------------------------------------------------------------
create or replace function public.save_costume(p jsonb)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  cid         uuid := nullif(p->>'id', '')::uuid;
  tag_ids     uuid[] := public.jsonb_uuid_array(p->'tag_ids');
  piece       jsonb;
  pid         uuid;
  sz          jsonb;
  psid        uuid;
  ids         uuid[];
  keep_pieces uuid[] := '{}';
  ord         integer := 0;
  m           record;
begin
  if cid is null then
    insert into public.costumes (title, character_id, category_id, style_id, location_id, condition_id, show_name, show_year, cost, notes)
    values (
      btrim(p->>'title'),
      nullif(p->>'character_id', '')::uuid, nullif(p->>'category_id', '')::uuid, nullif(p->>'style_id', '')::uuid,
      nullif(p->>'location_id', '')::uuid, nullif(p->>'condition_id', '')::uuid,
      nullif(btrim(p->>'show_name'), ''), nullif(p->>'show_year', '')::integer,
      nullif(p->>'cost', '')::numeric, nullif(btrim(p->>'notes'), '')
    )
    returning id into cid;
  else
    update public.costumes set
      title = btrim(p->>'title'),
      character_id = nullif(p->>'character_id', '')::uuid,
      category_id = nullif(p->>'category_id', '')::uuid,
      style_id = nullif(p->>'style_id', '')::uuid,
      location_id = nullif(p->>'location_id', '')::uuid,
      condition_id = nullif(p->>'condition_id', '')::uuid,
      show_name = nullif(btrim(p->>'show_name'), ''),
      show_year = nullif(p->>'show_year', '')::integer,
      cost = nullif(p->>'cost', '')::numeric,
      notes = nullif(btrim(p->>'notes'), '')
    where id = cid;
    if not found then
      raise exception 'Costume not found' using errcode = 'P0002';
    end if;
  end if;

  -- tags
  delete from public.costume_tags where costume_id = cid and tag_id <> all (tag_ids);
  insert into public.costume_tags (costume_id, tag_id)
  select cid, t from unnest(tag_ids) t
  on conflict do nothing;

  -- pieces
  for piece in select * from jsonb_array_elements(coalesce(p->'pieces', '[]'::jsonb)) loop
    ord := ord + 10;
    pid := nullif(piece->>'id', '')::uuid;
    if pid is null then
      insert into public.costume_pieces (costume_id, item_id, notes, sort_order)
      values (cid, (piece->>'item_id')::uuid, nullif(btrim(piece->>'notes'), ''), ord)
      returning id into pid;
    else
      update public.costume_pieces set
        item_id = (piece->>'item_id')::uuid,
        notes = nullif(btrim(piece->>'notes'), ''),
        sort_order = ord
      where id = pid and costume_id = cid;
      if not found then
        raise exception 'Piece % does not belong to this costume', pid using errcode = 'P0002';
      end if;
    end if;
    keep_pieces := keep_pieces || pid;

    ids := public.jsonb_uuid_array(piece->'color_ids');
    delete from public.piece_colors where piece_id = pid and color_id <> all (ids);
    insert into public.piece_colors (piece_id, color_id) select pid, x from unnest(ids) x on conflict do nothing;

    ids := public.jsonb_uuid_array(piece->'material_ids');
    delete from public.piece_materials where piece_id = pid and material_id <> all (ids);
    insert into public.piece_materials (piece_id, material_id) select pid, x from unnest(ids) x on conflict do nothing;

    select coalesce(array_agg((s->>'size_id')::uuid), '{}') into ids
    from jsonb_array_elements(coalesce(piece->'sizes', '[]'::jsonb)) s;
    delete from public.piece_sizes where piece_id = pid and size_id <> all (ids);

    for sz in select * from jsonb_array_elements(coalesce(piece->'sizes', '[]'::jsonb)) loop
      insert into public.piece_sizes (piece_id, size_id, quantity)
      values (pid, (sz->>'size_id')::uuid, greatest(coalesce((sz->>'quantity')::integer, 0), 0))
      on conflict (piece_id, size_id) do update set quantity = excluded.quantity
      returning id into psid;

      delete from public.piece_size_measurements pm
      where pm.piece_size_id = psid
        and not exists (
          select 1 from jsonb_each_text(coalesce(sz->'measurements', '{}'::jsonb)) e
          where e.key::uuid = pm.size_field_id and btrim(e.value) <> ''
        );
      for m in
        select e.key::uuid as field_id, btrim(e.value) as val
        from jsonb_each_text(coalesce(sz->'measurements', '{}'::jsonb)) e
        where btrim(e.value) <> ''
      loop
        insert into public.piece_size_measurements (piece_size_id, size_field_id, value)
        values (psid, m.field_id, m.val)
        on conflict (piece_size_id, size_field_id) do update set value = excluded.value;
      end loop;
    end loop;
  end loop;

  delete from public.costume_pieces where costume_id = cid and id <> all (keep_pieces);

  return cid;
end;
$$;

-- -----------------------------------------------------------------------------
-- duplicate_costume: copy a costume with tags, pieces, colors, materials,
-- sizes, and measurements. Photos and check-out history are not copied.
-- -----------------------------------------------------------------------------
create or replace function public.duplicate_costume(p_id uuid)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  new_id uuid;
  src    record;
  new_piece uuid;
  src_size record;
  new_size uuid;
begin
  insert into public.costumes (title, character_id, category_id, style_id, location_id, condition_id, show_name, show_year, cost, notes)
  select title || ' (copy)', character_id, category_id, style_id, location_id, condition_id, show_name, show_year, cost, notes
  from public.costumes where id = p_id
  returning id into new_id;
  if new_id is null then
    raise exception 'Costume not found' using errcode = 'P0002';
  end if;

  insert into public.costume_tags (costume_id, tag_id)
  select new_id, tag_id from public.costume_tags where costume_id = p_id;

  for src in select * from public.costume_pieces where costume_id = p_id order by sort_order loop
    insert into public.costume_pieces (costume_id, item_id, notes, sort_order)
    values (new_id, src.item_id, src.notes, src.sort_order)
    returning id into new_piece;
    insert into public.piece_colors (piece_id, color_id) select new_piece, color_id from public.piece_colors where piece_id = src.id;
    insert into public.piece_materials (piece_id, material_id) select new_piece, material_id from public.piece_materials where piece_id = src.id;
    for src_size in select * from public.piece_sizes where piece_id = src.id loop
      insert into public.piece_sizes (piece_id, size_id, quantity)
      values (new_piece, src_size.size_id, src_size.quantity)
      returning id into new_size;
      insert into public.piece_size_measurements (piece_size_id, size_field_id, value)
      select new_size, size_field_id, value from public.piece_size_measurements where piece_size_id = src_size.id;
    end loop;
  end loop;

  return new_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- create_checkout: one check-out to a dancer or class with all its lines.
-- { "recipient_type": "dancer"|"class", "dancer_id": uuid?, "class_id": uuid?,
--   "event_name": text?, "date_out": date?, "expected_return_date": date?, "notes": text?,
--   "items": [ { "costume_id": uuid, "piece_id": uuid?, "size_id": uuid?, "quantity": int,
--                "assigned_dancer_id": uuid?, "condition_out_id": uuid?, "notes": text? } ] }
-- -----------------------------------------------------------------------------
create or replace function public.create_checkout(p jsonb)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  co_id uuid;
begin
  if jsonb_array_length(coalesce(p->'items', '[]'::jsonb)) = 0 then
    raise exception 'Add at least one item to check out' using errcode = '22023';
  end if;

  insert into public.checkouts (recipient_type, dancer_id, class_id, event_name, date_out, expected_return_date, notes)
  values (
    (p->>'recipient_type')::public.recipient_type,
    nullif(p->>'dancer_id', '')::uuid,
    nullif(p->>'class_id', '')::uuid,
    nullif(btrim(p->>'event_name'), ''),
    coalesce(nullif(p->>'date_out', '')::date, current_date),
    nullif(p->>'expected_return_date', '')::date,
    nullif(btrim(p->>'notes'), '')
  )
  returning id into co_id;

  insert into public.checkout_items (checkout_id, costume_id, piece_id, size_id, quantity, assigned_dancer_id, condition_out_id, notes)
  select
    co_id,
    (i->>'costume_id')::uuid,
    nullif(i->>'piece_id', '')::uuid,
    nullif(i->>'size_id', '')::uuid,
    greatest(coalesce((i->>'quantity')::integer, 1), 1),
    nullif(i->>'assigned_dancer_id', '')::uuid,
    nullif(i->>'condition_out_id', '')::uuid,
    nullif(btrim(i->>'notes'), '')
  from jsonb_array_elements(p->'items') i;

  return co_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- check_in: return one or more lines (fully or partially).
-- { "date_returned": date?, "condition_in_id": uuid?, "notes": text?,
--   "items": [ { "checkout_item_id": uuid, "quantity": int, "condition_in_id": uuid?, "notes": text? } ] }
-- -----------------------------------------------------------------------------
create or replace function public.check_in(p jsonb)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  n integer;
begin
  insert into public.checkin_events (checkout_item_id, quantity, date_returned, condition_in_id, notes)
  select
    (i->>'checkout_item_id')::uuid,
    (i->>'quantity')::integer,
    coalesce(nullif(p->>'date_returned', '')::date, current_date),
    coalesce(nullif(i->>'condition_in_id', '')::uuid, nullif(p->>'condition_in_id', '')::uuid),
    coalesce(nullif(btrim(i->>'notes'), ''), nullif(btrim(p->>'notes'), ''))
  from jsonb_array_elements(coalesce(p->'items', '[]'::jsonb)) i
  where coalesce((i->>'quantity')::integer, 0) > 0;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- -----------------------------------------------------------------------------
-- Views (security_invoker so RLS applies)
-- -----------------------------------------------------------------------------
create or replace view public.piece_size_stock
with (security_invoker = true) as
select
  ps.id as piece_size_id,
  ps.piece_id,
  p.costume_id,
  p.item_id,
  it.name as item_name,
  p.sort_order as piece_order,
  ps.size_id,
  sz.name as size_name,
  sz.sort_order as size_order,
  ps.quantity,
  coalesce((
    select sum(ci.quantity - ci.quantity_returned)
    from public.checkout_items ci
    where ci.piece_id = ps.piece_id and ci.size_id = ps.size_id and ci.quantity_returned < ci.quantity
  ), 0)::integer as out_quantity
from public.piece_sizes ps
join public.costume_pieces p on p.id = ps.piece_id
join public.list_entries it on it.id = p.item_id
join public.list_entries sz on sz.id = ps.size_id;

create or replace view public.costume_cards
with (security_invoker = true) as
select
  c.id, c.title, c.archived, c.show_name, c.show_year, c.cost, c.notes, c.created_at, c.updated_at,
  c.category_id, cat.name as category_name,
  c.style_id, sty.name as style_name,
  c.character_id, ch.name as character_name,
  c.location_id, loc.name as location_name,
  c.condition_id, cond.name as condition_name,
  s.total_quantity, s.out_quantity, s.status,
  ph.storage_path as cover_path,
  ph.thumb_path as cover_thumb_path,
  (select count(*) from public.costume_pieces p where p.costume_id = c.id)::integer as piece_count,
  coalesce((select array_agg(ct.tag_id) from public.costume_tags ct where ct.costume_id = c.id), '{}') as tag_ids,
  coalesce((select array_agg(distinct pc.color_id) from public.piece_colors pc join public.costume_pieces p on p.id = pc.piece_id where p.costume_id = c.id), '{}') as color_ids,
  coalesce((select array_agg(distinct pm.material_id) from public.piece_materials pm join public.costume_pieces p on p.id = pm.piece_id where p.costume_id = c.id), '{}') as material_ids,
  coalesce((select array_agg(distinct ps.size_id) from public.piece_sizes ps join public.costume_pieces p on p.id = ps.piece_id where p.costume_id = c.id), '{}') as size_ids,
  cs.document
from public.costumes c
left join public.list_entries cat  on cat.id = c.category_id
left join public.list_entries sty  on sty.id = c.style_id
left join public.list_entries ch   on ch.id = c.character_id
left join public.list_entries loc  on loc.id = c.location_id
left join public.list_entries cond on cond.id = c.condition_id
left join public.costume_stock s on s.costume_id = c.id
left join public.costume_search cs on cs.costume_id = c.id
left join lateral (
  select storage_path, thumb_path from public.photos
  where owner_type = 'costume' and owner_id = c.id
  order by is_cover desc, sort_order, created_at
  limit 1
) ph on true;

create or replace view public.costume_shows
with (security_invoker = true) as
select distinct show_name, show_year
from public.costumes
where show_name is not null and not archived;

create or replace view public.checkout_item_details
with (security_invoker = true) as
select
  ci.id, ci.checkout_id, ci.costume_id, ci.piece_id, ci.size_id,
  ci.quantity, ci.quantity_returned,
  (ci.quantity - ci.quantity_returned) as quantity_out,
  ci.notes as item_notes,
  ci.assigned_dancer_id, ad.full_name as assigned_dancer_name,
  ci.condition_out_id, cond.name as condition_out_name,
  co.recipient_type, co.dancer_id, co.class_id,
  coalesce(d.full_name, cl.name) as recipient_name,
  co.event_name, co.date_out, co.expected_return_date, co.notes as checkout_notes,
  co.created_at,
  c.title as costume_title,
  it.name as item_name,
  sz.name as size_name,
  (select max(e.date_returned) from public.checkin_events e where e.checkout_item_id = ci.id) as last_returned,
  ph.thumb_path as cover_thumb_path
from public.checkout_items ci
join public.checkouts co on co.id = ci.checkout_id
join public.costumes c on c.id = ci.costume_id
left join public.dancers d on d.id = co.dancer_id
left join public.classes cl on cl.id = co.class_id
left join public.dancers ad on ad.id = ci.assigned_dancer_id
left join public.costume_pieces p on p.id = ci.piece_id
left join public.list_entries it on it.id = p.item_id
left join public.list_entries sz on sz.id = ci.size_id
left join public.list_entries cond on cond.id = ci.condition_out_id
left join lateral (
  select thumb_path from public.photos
  where owner_type = 'costume' and owner_id = ci.costume_id
  order by is_cover desc, sort_order, created_at
  limit 1
) ph on true;

-- How many records use each list entry (for the delete warning in Manage Lists).
create or replace function public.list_entry_usage(p_id uuid)
returns integer
language sql stable
set search_path = ''
as $$
  select (
    (select count(*) from public.costumes c where p_id in (c.character_id, c.category_id, c.style_id, c.location_id, c.condition_id)) +
    (select count(*) from public.costume_tags where tag_id = p_id) +
    (select count(*) from public.costume_pieces where item_id = p_id) +
    (select count(*) from public.piece_colors where color_id = p_id) +
    (select count(*) from public.piece_materials where material_id = p_id) +
    (select count(*) from public.piece_sizes where size_id = p_id) +
    (select count(*) from public.piece_size_measurements where size_field_id = p_id) +
    (select count(*) from public.checkout_items ci where p_id in (ci.size_id, ci.condition_out_id)) +
    (select count(*) from public.checkin_events where condition_in_id = p_id)
  )::integer;
$$;

revoke execute on function public.save_costume(jsonb) from public, anon;
revoke execute on function public.duplicate_costume(uuid) from public, anon;
revoke execute on function public.create_checkout(jsonb) from public, anon;
revoke execute on function public.check_in(jsonb) from public, anon;
revoke execute on function public.reorder_list_entries(uuid[]) from public, anon;
revoke execute on function public.list_entry_usage(uuid) from public, anon;
grant execute on function public.save_costume(jsonb) to authenticated, service_role;
grant execute on function public.duplicate_costume(uuid) to authenticated, service_role;
grant execute on function public.create_checkout(jsonb) to authenticated, service_role;
grant execute on function public.check_in(jsonb) to authenticated, service_role;
grant execute on function public.reorder_list_entries(uuid[]) to authenticated, service_role;
grant execute on function public.list_entry_usage(uuid) to authenticated, service_role;
