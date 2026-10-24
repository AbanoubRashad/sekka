-- pgTAP: RLS boundaries and the order state machine.
-- Runs inside a transaction that is rolled back, against the seeded database.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(17);

-- ---------- fixtures (as postgres) ----------
-- seeded ids are deterministic (see scripts/gen_seed.py)
create temp table ids as
select
  (select id from auth.users where email = 'customer@sekka.demo') as customer,
  (select id from auth.users where email = 'customer2@sekka.demo') as customer2,
  (select id from auth.users where email = 'partner@sekka.demo') as partner,
  (select id from auth.users where email = 'courier01@sekka.demo') as courier_user,
  (select c.id from public.couriers c join auth.users u on u.id = c.user_id where u.email = 'courier01@sekka.demo') as courier,
  (select id from public.restaurants where slug = 'koshary-beit-el-omda') as restaurant,
  (select id from public.restaurants where slug = 'feteer-el-rokn') as other_restaurant;
grant select on ids to anon, authenticated;

insert into public.orders (id, customer_id, restaurant_id, address_snapshot, dropoff, subtotal, delivery_fee, total, payment_method, delivery_code)
select '00000000-0000-4000-8000-0000000000a1', customer, restaurant, '{"label":"home"}',
       extensions.st_setsrid(extensions.st_makepoint(30.944, 29.974), 4326)::extensions.geography,
       13000, 1500, 14500, 'cash', '4827'
from ids;

create or replace function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
end;
$$;

-- 1. every public table has RLS on
select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity),
  0,
  'every public table has row level security enabled'
);

-- ---------- guests ----------
set local role anon;
select is((select count(*)::int from public.restaurants), 20, 'guests see the 20 approved restaurants');
select is((select count(*)::int from public.restaurants where slug = 'pending-place'), 0, 'guests cannot see pending restaurants');
select is((select count(*)::int from public.orders), 0, 'guests cannot read orders');
select ok((select count(*) from public.menu_items) > 0, 'guests can read menus of approved restaurants');
reset role;

-- ---------- customers ----------
select pg_temp.act_as((select customer2 from ids));
select is((select count(*)::int from public.orders where customer_id <> auth.uid()), 0, 'a customer cannot read another customer''s orders');
select throws_ok(
  $$ update public.profiles set role = 'admin' where id = auth.uid() $$,
  '42501', null,
  'a user cannot change their own role'
);
reset role;

select pg_temp.act_as((select customer from ids));
select is((select count(*)::int from public.orders where id = '00000000-0000-4000-8000-0000000000a1'), 1, 'the customer reads their own order');
select throws_ok(
  $$ select public.transition_order('00000000-0000-4000-8000-0000000000a1', 'accepted', '{"prep_minutes":15}') $$,
  'P0001', null,
  'a customer cannot accept an order'
);
select throws_ok(
  $$ update public.orders set status = 'delivered' $$,
  '42501', null,
  'clients cannot update order status directly'
);
reset role;

-- ---------- partner ----------
select pg_temp.act_as((select partner from ids));
select throws_ok(
  $$ select public.transition_order('00000000-0000-4000-8000-0000000000a1', 'accepted', '{"prep_minutes":2}') $$,
  '22023', null,
  'prep time must be between 5 and 90 minutes'
);
select is(
  (select status::text from public.transition_order('00000000-0000-4000-8000-0000000000a1', 'accepted', '{"prep_minutes":15}')),
  'accepted',
  'the restaurant owner accepts the order'
);
select throws_ok(
  $$ select public.transition_order('00000000-0000-4000-8000-0000000000a1', 'delivered', '{"delivery_code":"4827"}') $$,
  'P0001', null,
  'accepted cannot jump straight to delivered'
);
select lives_ok(
  $$ select public.transition_order('00000000-0000-4000-8000-0000000000a1', 'preparing');
     select public.transition_order('00000000-0000-4000-8000-0000000000a1', 'ready') $$,
  'the restaurant moves the order to preparing and ready'
);
reset role;

-- assign the courier (dispatch does this in Phase 3)
update public.orders set courier_id = (select courier from ids) where id = '00000000-0000-4000-8000-0000000000a1';

-- ---------- courier ----------
select pg_temp.act_as((select courier_user from ids));
select lives_ok(
  $$ select public.transition_order('00000000-0000-4000-8000-0000000000a1', 'picked_up') $$,
  'the assigned courier picks up the order'
);
select throws_ok(
  $$ select public.transition_order('00000000-0000-4000-8000-0000000000a1', 'delivered', '{"delivery_code":"0000"}') $$,
  '22023', null,
  'delivery needs the right code'
);
select is(
  (select status::text from public.transition_order('00000000-0000-4000-8000-0000000000a1', 'delivered', '{"delivery_code":"4827"}')),
  'delivered',
  'the courier delivers with the right code'
);
reset role;

select * from finish();
rollback;
