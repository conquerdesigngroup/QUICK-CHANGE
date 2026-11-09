-- Behavior test for the foundation migration (run on local Postgres with stub_supabase.sql).
\set ON_ERROR_STOP 1
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@example.com', '{"full_name":"Ada Admin"}'),
  ('00000000-0000-0000-0000-00000000000b', 'team@example.com', '{"full_name":"Tom Team","created_by":"00000000-0000-0000-0000-00000000000a"}');
select id, full_name, role, created_by from public.profiles order by email;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';  -- team member
select public.log_login();

insert into public.list_entries (list_type, name) values ('category','Ballet'),('tag','Sparkly'),('item','Tutu'),('color','Pink'),('material','Tulle'),('character','Sugar Plum Fairy'),('location','Bin 4');
insert into public.costumes (title, category_id, character_id, location_id, show_name, show_year, condition_id)
select 'Sugar Plum Fairy', (select id from list_entries where name='Ballet'), (select id from list_entries where name='Sugar Plum Fairy'),
       (select id from list_entries where name='Bin 4'), 'Nutcracker', 2026, (select id from list_entries where name='Good');
insert into costume_tags select (select id from costumes), (select id from list_entries where name='Sparkly');
insert into costume_pieces (costume_id, item_id) select (select id from costumes), (select id from list_entries where name='Tutu');
insert into piece_colors (piece_id, color_id) select (select id from costume_pieces), (select id from list_entries where name='Pink');
insert into piece_materials (piece_id, material_id) select (select id from costume_pieces), (select id from list_entries where name='Tulle');
insert into piece_sizes (piece_id, size_id, quantity) select (select id from costume_pieces), (select id from list_entries where name='Child S'), 3;
insert into piece_sizes (piece_id, size_id, quantity) select (select id from costume_pieces), (select id from list_entries where name='Child M'), 7;
insert into piece_size_measurements (piece_size_id, size_field_id, value)
  select (select id from piece_sizes where quantity=3), (select id from list_entries where name='Waist'), '22';

-- wrong list type must fail
do $$ begin
  insert into costumes (title, category_id) select 'Bad', (select id from list_entries where name='Pink');
  raise exception 'expected list type failure';
exception when check_violation then raise notice 'OK: wrong list type rejected';
end $$;

select costume_id is not null as has_search, document @@ to_tsquery('simple','tulle') as finds_tulle,
       document @@ to_tsquery('simple','nutcracker') as finds_show from costume_search;
select status, total_quantity, out_quantity from costume_stock;

-- check out 4 x Child M to a dancer
insert into dancers (full_name) values ('Clara Stahlbaum');
insert into checkouts (recipient_type, dancer_id, event_name) select 'dancer', (select id from dancers), 'Nutcracker 2026';
insert into checkout_items (checkout_id, costume_id, piece_id, size_id, quantity)
  select (select id from checkouts), (select id from costumes), (select id from costume_pieces), (select id from list_entries where name='Child M'), 4;
select 'after checkout' as step, status, total_quantity, out_quantity from costume_stock;
insert into checkin_events (checkout_item_id, quantity, condition_in_id) select (select id from checkout_items), 3, (select id from list_entries where name='Good');
select 'after partial return' as step, status, out_quantity, (select quantity_returned from checkout_items) from costume_stock;
do $$ begin
  insert into checkin_events (checkout_item_id, quantity) select (select id from checkout_items), 5;
  raise exception 'expected over-return failure';
exception when check_violation then raise notice 'OK: over-return rejected';
end $$;
insert into checkin_events (checkout_item_id, quantity) select (select id from checkout_items), 1;
select 'after full return' as step, status from costume_stock;

-- rename list entry -> search refreshes
update list_entries set name = 'Netting' where name = 'Tulle';
select document @@ to_tsquery('simple','netting') as finds_renamed from costume_search;
-- archive
update list_entries set archived = true where name = 'Sparkly';

-- team member cannot delete records, read the log, or change own role
delete from costumes;  -- silently 0 rows under RLS
select count(*) as costumes_still_there from costumes;
select count(*) as team_sees_log_rows from activity_log;
do $$ begin
  update profiles set role = 'admin' where id = auth.uid();
  raise exception 'expected role change failure';
exception when insufficient_privilege then raise notice 'OK: self-promotion rejected';
end $$;
-- team member can remove a tag
delete from costume_tags;
select count(*) as tags_after_delete from costume_tags;

-- admin
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$ begin
  delete from list_entries where name = 'Ballet';
  raise exception 'expected in-use delete failure';
exception when foreign_key_violation then raise notice 'OK: in-use list entry delete blocked';
end $$;
update profiles set active = false where email = 'team@example.com';
select action, entity_type, entity_name, user_name, before, after
from activity_log order by id;

-- deactivated user sees nothing
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select count(*) as deactivated_sees_costumes from costumes;
reset role;
