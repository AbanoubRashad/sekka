-- pgTAP: partner + courier operations, column rights and the delivery code.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(18);

create temp table f as
select
  (select id from auth.users where email = 'customer@sekka.demo') as customer,
  (select id from auth.users where email = 'partner@sekka.demo') as partner,
  (select id from auth.users where email = 'courier01@sekka.demo') as c1_user,
  (select id from auth.users where email = 'courier02@sekka.demo') as c2_user,
  (select id from public.restaurants where slug = 'koshary-beit-el-omda') as restaurant,
  (select id from public.addresses where label = 'البيت' and user_id = (select id from auth.users where email = 'customer@sekka.demo')) as home,
  (select i.id from public.menu_items i join public.restaurants r on r.id = i.restaurant_id
     where r.slug = 'koshary-beit-el-omda' and i.name_en = 'Koshary with Liver') as liver;
grant select on f to anon, authenticated;

create or replace function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
end;
$$;

-- column rights -----------------------------------------------------------------
select pg_temp.act_as((select partner from f));
select throws_ok(
  $$ update public.restaurants set status = 'approved', rating_avg = 5 where id = (select restaurant from f) $$,
  '42501', null, 'an owner cannot change approval status or rating'
);
select lives_ok(
  $$ update public.restaurants set is_open = true where id = (select restaurant from f) $$,
  'an owner can open and close their restaurant'
);
reset role;

select pg_temp.act_as((select c1_user from f));
select throws_ok(
  $$ update public.couriers set rating_avg = 5 where user_id = (select c1_user from f) $$,
  '42501', null, 'a courier cannot change their rating'
);
update public.couriers set is_online = false where user_id = (select c1_user from f);
select is((select public.available_orders()), '[]'::jsonb, 'offline couriers see no orders');
reset role;

-- a fresh order ---------------------------------------------------------------
select pg_temp.act_as((select customer from f));
create temp table o as
select (public.place_order(jsonb_build_object(
  'restaurant_id', restaurant, 'address_id', home, 'payment_method', 'cash',
  'idempotency_key', 'flow-1',
  'items', jsonb_build_array(jsonb_build_object('menu_item_id', liver, 'quantity', 1))
)) ->> 'order_id')::uuid as id from f;
grant select on o to authenticated;
select is(
  (select delivery_code from public.orders where id = (select id from o)), null,
  'the delivery code is not stored on the order row'
);
select matches(public.order_delivery_code((select id from o)), '^[0-9]{4}$', 'the customer can read the code');
reset role;

select pg_temp.act_as((select partner from f));
select is(public.order_delivery_code((select id from o)), null, 'the restaurant cannot read the code');
select lives_ok(
  $$ select public.transition_order((select id from o), 'accepted', '{"prep_minutes": 15}') $$,
  'the partner accepts with a prep time'
);
reset role;

-- dispatch --------------------------------------------------------------------
select pg_temp.act_as((select c1_user from f));
update public.couriers set is_online = true where user_id = (select c1_user from f);
select ok(
  (select public.available_orders() @> jsonb_build_array(jsonb_build_object('id', (select id from o)))),
  'an online courier sees the accepted order'
);
select is(
  (select public.claim_order((select id from o)) ->> 'order_id')::uuid, (select id from o),
  'the courier claims it'
);
select is(public.order_delivery_code((select id from o)), null, 'the courier cannot read the code');
select lives_ok($$ select public.report_location(29.972, 30.948, 90, 8) $$, 'the courier reports a location');
reset role;

select pg_temp.act_as((select c2_user from f));
update public.couriers set is_online = true where user_id = (select c2_user from f);
select throws_ok(
  $$ select public.claim_order((select id from o)) $$, 'P0001', null, 'a second courier cannot take it'
);
reset role;

select pg_temp.act_as((select customer from f));
select isnt(
  (select public.order_tracking((select id from o)) -> 'courier' ->> 'lat'), null,
  'the customer sees the courier on the map'
);
reset role;

-- delivery --------------------------------------------------------------------
select pg_temp.act_as((select partner from f));
select public.transition_order((select id from o), 'preparing');
select public.transition_order((select id from o), 'ready');
reset role;

select pg_temp.act_as((select c1_user from f));
select public.transition_order((select id from o), 'picked_up');
select throws_ok(
  $$ select public.transition_order((select id from o), 'delivered', '{"delivery_code": "xxxx"}') $$,
  '22023', null, 'a wrong code cannot close the order'
);
reset role;

create temp table code as select delivery_code::text as v from public.order_secrets where order_id = (select id from o);
grant select on code to authenticated;
select pg_temp.act_as((select c1_user from f));
select is(
  (select (public.transition_order((select id from o), 'delivered', jsonb_build_object('delivery_code', (select v from code)))).status::text),
  'delivered', 'the right code delivers the order'
);
reset role;

select is(
  (select active_order_id from public.couriers where user_id = (select c1_user from f)), null,
  'the courier is free again'
);
select is(
  (select count(*)::int from public.courier_offers where order_id = (select id from o) and status = 'accepted'), 1,
  'the claim is recorded as an accepted offer'
);

select * from finish();
rollback;
