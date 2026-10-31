-- pgTAP: order lines keep the item name in both languages (000013).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(4);

create temp table f as
select
  (select id from auth.users where email = 'customer@sekka.demo') as customer,
  (select id from public.restaurants where slug = 'koshary-beit-el-omda') as restaurant,
  (select id from public.addresses where label = 'البيت' and user_id = (select id from auth.users where email = 'customer@sekka.demo')) as home,
  (select i.id from public.menu_items i join public.restaurants r on r.id = i.restaurant_id
     where r.slug = 'koshary-beit-el-omda' and i.name_en = 'Rice Pudding') as pudding;
grant select on f to anon, authenticated;

create or replace function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
end;
$$;

select pg_temp.act_as((select customer from f));
select public.place_order(jsonb_build_object(
  'restaurant_id', restaurant, 'address_id', home, 'payment_method', 'cash', 'idempotency_key', 'names-1',
  'locale', 'en',
  'items', jsonb_build_array(jsonb_build_object('menu_item_id', pudding, 'quantity', 3))
)) from f;
reset role;

select is(
  (select oi.name_snapshot from public.order_items oi join public.orders o on o.id = oi.order_id
   where o.idempotency_key = 'names-1'),
  'Rice Pudding', 'name_snapshot is still the name the customer saw');
select is(
  (select oi.names_snapshot ->> 'ar' from public.order_items oi join public.orders o on o.id = oi.order_id
   where o.idempotency_key = 'names-1'),
  'رز بلبن', 'the Arabic name is kept as well');
select is(
  (select oi.names_snapshot ->> 'en' from public.order_items oi join public.orders o on o.id = oi.order_id
   where o.idempotency_key = 'names-1'),
  'Rice Pudding', 'and the English one');
select is(
  (select count(*)::int from public.order_items where menu_item_id is not null and names_snapshot is null),
  0, 'past order lines got both names too');

select * from finish();
rollback;
