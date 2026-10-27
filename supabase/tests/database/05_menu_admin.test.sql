-- pgTAP: menu editor guards (000011) and admin approvals / zones (000012).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(11);

create temp table f as
select
  (select id from auth.users where email = 'customer@sekka.demo') as customer,
  (select id from auth.users where email = 'partner@sekka.demo') as partner,
  (select id from auth.users where email = 'admin@sekka.demo') as admin,
  (select id from public.restaurants where slug = 'koshary-beit-el-omda') as own_restaurant,
  (select id from public.restaurants where slug = 'koshary-beit-el-omda') as restaurant,
  (select c.id from public.menu_categories c join public.restaurants r on r.id = c.restaurant_id
     where r.slug = 'koshary-beit-el-omda' limit 1) as own_category,
  (select c.id from public.menu_categories c join public.restaurants r on r.id = c.restaurant_id
     where r.owner_id <> (select id from auth.users where email = 'partner@sekka.demo') limit 1) as other_category,
  (select id from public.zones where slug = 'october') as october;
grant select on f to anon, authenticated;

create or replace function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
end;
$$;

-- ---------- menu editor ----------
select pg_temp.act_as((select partner from f));
select lives_ok(
  $$ insert into public.menu_items (category_id, restaurant_id, name_ar, name_en, price)
     select own_category, own_restaurant, 'صنف تجربة', 'Test item', 1000 from f $$,
  'the owner adds an item to their own category');
select throws_ok(
  $$ insert into public.menu_items (category_id, restaurant_id, name_ar, name_en, price)
     select other_category, own_restaurant, 'تسلل', 'Sneaky', 1000 from f $$,
  '22023', 'the category belongs to another restaurant',
  'an item cannot be put in another restaurant''s category');
select throws_ok(
  $$ update public.menu_items set image_path = 'https://evil.example/x.png' where name_en = 'Test item' $$,
  '23514', null, 'photos must come from the sample set or the menu-images bucket');
select lives_ok(
  $$ update public.menu_items
     set image_path = 'https://qvxqginaegdmhhzwmeaj.supabase.co/storage/v1/object/public/menu-images/'
                      || (select own_restaurant from f) || '/photo.webp'
     where name_en = 'Test item' $$,
  'a bucket photo is accepted');
reset role;

-- ---------- approvals ----------
select pg_temp.act_as((select partner from f));
select throws_ok(
  $$ select public.admin_set_restaurant_status((select own_restaurant from f), 'approved') $$,
  '42501', null, 'owners cannot approve or suspend restaurants');
reset role;

select pg_temp.act_as((select admin from f));
select lives_ok(
  $$ select public.admin_set_restaurant_status((select restaurant from f), 'suspended') $$,
  'admins can suspend a restaurant');
reset role;
select is((select status::text from public.restaurants where id = (select restaurant from f)), 'suspended',
  'the status changes');

-- drop the admin's claims too, or is_admin() still sees them
select set_config('request.jwt.claims', '', true);
set local role anon;
select is((select count(*)::int from public.restaurants where slug = 'koshary-beit-el-omda'), 0,
  'a suspended restaurant is hidden from visitors');
reset role;

-- ---------- zones ----------
-- RLS lets the update through silently with zero rows, so check the value afterwards
select pg_temp.act_as((select partner from f));
update public.zones set per_km_fee = 1 where slug = 'october';
reset role;
select isnt((select per_km_fee from public.zones where slug = 'october'), 1, 'non-admins cannot change zones');

select pg_temp.act_as((select admin from f));
select throws_ok(
  $$ update public.zones set base_delivery_fee = 999999 where slug = 'october' $$,
  '23514', null, 'fees stay within range');
select throws_ok(
  $$ update public.zones set slug = 'moved' where slug = 'october' $$,
  '42501', null, 'zone slugs and shapes are not editable');
reset role;

select * from finish();
rollback;
