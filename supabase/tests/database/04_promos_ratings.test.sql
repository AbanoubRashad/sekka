-- pgTAP: promo codes (preview + place_order + limits) and ratings (rate_order + averages).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(17);

create temp table f as
select
  (select id from auth.users where email = 'customer@sekka.demo') as customer,
  (select id from auth.users where email = 'customer2@sekka.demo') as customer2,
  (select id from public.restaurants where slug = 'koshary-beit-el-omda') as restaurant,
  (select id from public.addresses where label = 'البيت' and user_id = (select id from auth.users where email = 'customer@sekka.demo')) as home,
  (select i.id from public.menu_items i join public.restaurants r on r.id = i.restaurant_id
     where r.slug = 'koshary-beit-el-omda' and i.name_en = 'Jumbo Koshary') as jumbo,
  (select o.id from public.options o join public.option_groups g on g.id = o.group_id join public.menu_items i on i.id = g.item_id
     join public.restaurants r on r.id = i.restaurant_id
     where r.slug = 'koshary-beit-el-omda' and i.name_en = 'Jumbo Koshary' and o.name_en = 'Super Jumbo') as super_jumbo,
  (select i.id from public.menu_items i join public.restaurants r on r.id = i.restaurant_id
     where r.slug = 'koshary-beit-el-omda' and i.name_en = 'Rice Pudding') as pudding,
  -- a delivered order with a courier; its seeded rating is removed below so it can be rated again
  (select o.id from public.orders o join auth.users u on u.id = o.customer_id
     where u.email = 'customer@sekka.demo' and o.status = 'delivered' and o.courier_id is not null
     order by o.placed_at desc limit 1) as delivered;
grant select on f to anon, authenticated;

delete from public.ratings where order_id = (select delivered from f);
insert into public.promo_codes (code, kind, value, per_user_limit, expires_at)
  values ('OLD10', 'fixed', 1000, 5, now() - interval '1 day');
insert into public.promo_codes (code, kind, value, max_uses, per_user_limit)
  values ('ONCE5', 'fixed', 500, 1, 5);

create or replace function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
end;
$$;

-- jumbo (super jumbo) + rice pudding = 115 EGP items + 18 EGP delivery
create or replace function pg_temp.order_with(p_code text, p_key text) returns jsonb language sql as $$
  select jsonb_build_object(
    'restaurant_id', restaurant, 'address_id', home, 'payment_method', 'cash', 'idempotency_key', p_key,
    'promo_code', p_code,
    'items', jsonb_build_array(
      jsonb_build_object('menu_item_id', jumbo, 'quantity', 1, 'option_ids', jsonb_build_array(super_jumbo)),
      jsonb_build_object('menu_item_id', pudding, 'quantity', 1)
    )
  ) from f;
$$;

-- ---------- promos ----------
set local role anon;
select throws_ok($$ select public.check_promo('SEKKA3', 10000, 1800) $$, '42501', null, 'guests cannot check promo codes');
reset role;

select pg_temp.act_as((select customer from f));

select is((public.check_promo(' sekka3 ', 10000, 1800) ->> 'discount')::int, 1800,
  'free delivery takes off the fee; codes are trimmed and case-insensitive');
select is((public.check_promo('WELCOME20', 20000, 1800) ->> 'discount')::int, 4000, 'percent codes take a share of the items');
select throws_ok($$ select public.check_promo('WELCOME20', 5000, 1800) $$, '22023', 'promo code needs a bigger order',
  'the minimum subtotal is enforced');
select throws_ok($$ select public.check_promo('NOPE', 10000, 1800) $$, '22023', 'promo code not found', 'unknown codes are rejected');
select throws_ok($$ select public.check_promo('OLD10', 10000, 1800) $$, '22023', 'promo code expired', 'expired codes are rejected');

select is((public.place_order(pg_temp.order_with('WELCOME20', 'p-1')) ->> 'total')::int, 11000,
  'place_order applies the promo on its own prices: 133 - 20% of 115');
select is(
  (select discount from public.orders where idempotency_key = 'p-1'), 2300, 'the discount is stored on the order');
-- customers can't read promo_codes, so this check runs as the owner
reset role;
select is(
  (select p.code from public.orders o join public.promo_codes p on p.id = o.promo_code_id where o.idempotency_key = 'p-1'),
  'WELCOME20', 'the promo code is linked to the order');
select pg_temp.act_as((select customer from f));
select throws_ok($$ select public.place_order(pg_temp.order_with('WELCOME20', 'p-2')) $$, '22023', 'promo code used up',
  'the per-customer limit is enforced');
select is((public.place_order(pg_temp.order_with('ONCE5', 'p-3')) ->> 'total')::int, 12800, 'a fixed code takes its value off');
reset role;

select pg_temp.act_as((select customer2 from f));
select throws_ok($$ select public.check_promo('ONCE5', 10000, 1800) $$, '22023', 'promo code used up',
  'the total use limit is shared across customers');
reset role;

-- ---------- ratings ----------
select pg_temp.act_as((select customer from f));
select throws_ok(
  $$ select public.rate_order((select id from public.orders where idempotency_key = 'p-1'), 5) $$,
  'P0001', null, 'orders that are not delivered cannot be rated');
select throws_ok(
  $$ insert into public.ratings (order_id, restaurant_stars) values ((select delivered from f), 5) $$,
  '42501', null, 'ratings cannot be inserted directly');

create temp table before as
  select r.rating_count from public.restaurants r join public.orders o on o.restaurant_id = r.id
  where o.id = (select delivered from f);
select lives_ok($$ select public.rate_order((select delivered from f), 5, 4, 'great') $$, 'the customer rates a delivered order');
reset role;

select is(
  (select r.rating_count from public.restaurants r join public.orders o on o.restaurant_id = r.id where o.id = (select delivered from f)),
  (select rating_count + 1 from before),
  'the restaurant rating count goes up');

select pg_temp.act_as((select customer from f));
select throws_ok($$ select public.rate_order((select delivered from f), 3) $$, '23505', null, 'an order is rated once');
reset role;

select * from finish();
rollback;
