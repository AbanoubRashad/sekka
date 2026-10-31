-- pgTAP: courier approval (000016).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(9);

create temp table f as
select
  (select id from auth.users where email = 'admin@sekka.demo') as admin,
  (select id from auth.users where email = 'courier12@sekka.demo') as courier_user,
  (select c.id from public.couriers c join auth.users u on u.id = c.user_id where u.email = 'courier12@sekka.demo') as courier;
grant select on f to anon, authenticated;

create or replace function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
end;
$$;

select is((select count(*)::int from public.couriers where status <> 'approved'), 0, 'existing couriers are approved');
select is(
  (select column_default from information_schema.columns
   where table_schema = 'public' and table_name = 'couriers' and column_name = 'status'),
  '''pending''::courier_status', 'new couriers start pending');

select pg_temp.act_as((select courier_user from f));
select throws_ok(
  $$ select public.admin_set_courier_status((select courier from f), 'approved') $$,
  '42501', null, 'couriers cannot change their own status');
update public.couriers set is_online = true where user_id = (select courier_user from f);
reset role;

select pg_temp.act_as((select admin from f));
select lives_ok($$ select public.admin_set_courier_status((select courier from f), 'suspended') $$,
  'admins can suspend a courier');
reset role;
select is((select is_online from public.couriers where id = (select courier from f)), false,
  'suspending takes the courier offline');

select pg_temp.act_as((select courier_user from f));
select throws_ok(
  $$ update public.couriers set is_online = true where user_id = (select courier_user from f) $$,
  '42501', 'courier is not approved', 'a suspended courier cannot go online');
select is(public.available_orders(), '[]'::jsonb, 'and sees no open orders');
select throws_ok(
  $$ select public.claim_order(gen_random_uuid()) $$,
  '42501', 'courier is not approved', 'or claim one');
reset role;

select pg_temp.act_as((select admin from f));
select public.admin_set_courier_status((select courier from f), 'approved');
reset role;
select pg_temp.act_as((select courier_user from f));
select lives_ok(
  $$ update public.couriers set is_online = true where user_id = (select courier_user from f) $$,
  'once approved again they can go online');
reset role;

select * from finish();
rollback;
