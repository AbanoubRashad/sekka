-- pgTAP: place_order prices on the server and enforces every rule.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(13);

create temp table f as
select
  (select id from auth.users where email = 'customer@sekka.demo') as customer,
  (select id from auth.users where email = 'customer2@sekka.demo') as customer2,
  (select id from public.restaurants where slug = 'koshary-beit-el-omda') as restaurant,
  (select id from public.addresses where label = 'البيت' and user_id = (select id from auth.users where email = 'customer@sekka.demo')) as home,
  (select id from public.addresses where user_id = (select id from auth.users where email = 'customer2@sekka.demo') limit 1) as imbaba_home,
  (select i.id from public.menu_items i join public.restaurants r on r.id = i.restaurant_id
     where r.slug = 'koshary-beit-el-omda' and i.name_en = 'Jumbo Koshary') as jumbo,
  (select o.id from public.options o join public.option_groups g on g.id = o.group_id join public.menu_items i on i.id = g.item_id
     join public.restaurants r on r.id = i.restaurant_id
     where r.slug = 'koshary-beit-el-omda' and i.name_en = 'Jumbo Koshary' and o.name_en = 'Super Jumbo') as super_jumbo,
  (select i.id from public.menu_items i join public.restaurants r on r.id = i.restaurant_id
     where r.slug = 'koshary-beit-el-omda' and i.name_en = 'Rice Pudding') as pudding,
  (select i.id from public.menu_items i join public.restaurants r on r.id = i.restaurant_id
     where r.slug = 'feteer-el-rokn' limit 1) as other_item;
grant select on f to anon, authenticated;

create or replace function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
end;
$$;

-- input helper: jumbo (super jumbo) x1 + rice pudding x1 from the customer's home
create or replace function pg_temp.good_order(p_key text default null) returns jsonb language sql as $$
  select jsonb_build_object(
    'restaurant_id', restaurant, 'address_id', home, 'payment_method', 'cash', 'idempotency_key', p_key,
    'items', jsonb_build_array(
      jsonb_build_object('menu_item_id', jumbo, 'quantity', 1, 'option_ids', jsonb_build_array(super_jumbo)),
      jsonb_build_object('menu_item_id', pudding, 'quantity', 1, 'notes', 'extra nuts')
    )
  ) from f;
$$;

-- guests
set local role anon;
select throws_ok($$ select public.place_order(pg_temp.good_order()) $$, '42501', null, 'guests cannot call place_order');
reset role;

select pg_temp.act_as((select customer from f));

select is(
  (select (public.place_order(pg_temp.good_order('k-1')) ->> 'total')::int),
  13300,
  'prices come from the database: 85 + 30 EGP items + 18 EGP delivery'
);
select is(
  (select (public.delivery_quote(restaurant, home) ->> 'fee')::int from f),
  (select delivery_fee from public.orders where idempotency_key = 'k-1'),
  'the checkout quote matches the fee place_order charged'
);
select is(
  (select (public.place_order(pg_temp.good_order('k-1')) ->> 'duplicate')::boolean),
  true,
  'the same idempotency key returns the existing order'
);
select is(
  (select count(*)::int from public.orders where idempotency_key = 'k-1'),
  1,
  'retrying does not create a second order'
);
select is(
  (select array_agg(e.to_status::text) from public.order_events e join public.orders o on o.id = e.order_id where o.idempotency_key = 'k-1'),
  array['placed'],
  'a placed event is logged'
);
select is(
  (select options_snapshot -> 0 ->> 'name_en' from public.order_items i join public.orders o on o.id = i.order_id
    where o.idempotency_key = 'k-1' and i.unit_price_snapshot = 8500),
  'Super Jumbo',
  'chosen options are snapshotted on the line'
);
select throws_ok(
  $$ select public.place_order(pg_temp.good_order() || jsonb_build_object('items', jsonb_build_array(
       jsonb_build_object('menu_item_id', (select jumbo from f), 'quantity', 2)))) $$,
  '22023', null,
  'a required option group cannot be left empty'
);
select throws_ok(
  $$ select public.place_order(pg_temp.good_order() || jsonb_build_object('items', jsonb_build_array(
       jsonb_build_object('menu_item_id', (select other_item from f), 'quantity', 1)))) $$,
  '22023', null,
  'items from another restaurant are rejected'
);
select throws_ok(
  $$ select public.place_order(pg_temp.good_order() || jsonb_build_object('items', jsonb_build_array(
       jsonb_build_object('menu_item_id', (select pudding from f), 'quantity', 1)))) $$,
  'P0001', null,
  'orders below the minimum are rejected'
);
select throws_ok(
  $$ select public.place_order(pg_temp.good_order() || '{"payment_method":"card"}') $$,
  '0A000', null,
  'card payments are not available yet'
);
select throws_ok(
  $$ select public.place_order(pg_temp.good_order() || jsonb_build_object('address_id', (select imbaba_home from f))) $$,
  'P0002', null,
  'a customer cannot use someone else''s address'
);
reset role;

select pg_temp.act_as((select customer2 from f));
select throws_ok(
  $$ select public.place_order(pg_temp.good_order() || jsonb_build_object('address_id', (select imbaba_home from f))) $$,
  '22023', null,
  'addresses outside the restaurant''s zone are rejected'
);
reset role;

select * from finish();
rollback;
