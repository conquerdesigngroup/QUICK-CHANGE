-- Starter list entries. Safe to re-run (skips names that already exist).
insert into public.list_entries (list_type, name, sort_order)
select v.list_type::public.list_type, v.name, v.sort_order
from (values
  ('size', 'Child XS', 10), ('size', 'Child S', 20), ('size', 'Child M', 30),
  ('size', 'Child L', 40), ('size', 'Child XL', 50),
  ('size', 'Adult XS', 60), ('size', 'Adult S', 70), ('size', 'Adult M', 80),
  ('size', 'Adult L', 90), ('size', 'Adult XL', 100), ('size', 'Adult XXL', 110),
  ('size_field', 'Chest', 10), ('size_field', 'Waist', 20), ('size_field', 'Hips', 30),
  ('size_field', 'Girth', 40), ('size_field', 'Inseam', 50),
  ('condition', 'New', 10), ('condition', 'Excellent', 20), ('condition', 'Good', 30),
  ('condition', 'Fair', 40), ('condition', 'Needs Repair', 50), ('condition', 'Retired', 60)
) as v(list_type, name, sort_order)
on conflict (list_type, lower(name)) do nothing;

update public.list_entries set unit = 'in' where list_type = 'size_field' and unit is null;
