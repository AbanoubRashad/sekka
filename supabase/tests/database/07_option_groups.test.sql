-- pgTAP: owners edit their items' option groups; limits from 000014.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(7);

create temp table f as
select
  (select id from auth.users where email = 'partner@sekka.demo') as partner,
  (select id from auth.users where email = 'customer@sekka.demo') as customer,
  (select i.id from public.menu_items i join public.restaurants r on r.id = i.restaurant_id
     where r.slug = 'koshary-beit-el-omda' and i.name_en = 'Rice Pudding') as own_item,
  (select i.id from public.menu_items i join public.restaurants r on r.id = i.restaurant_id
     where r.owner_id <> (select id from auth.users where email = 'partner@sekka.demo') limit 1) as other_item;
grant select on f to anon, authenticated;

create or replace function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
end;
$$;

select pg_temp.act_as((select partner from f));
select lives_ok(
  $$ insert into public.option_groups (id, item_id, name_ar, name_en, min_select, max_select)
     select '00000000-0000-4000-8000-0000000000a1', own_item, 'الحجم', 'Size', 1, 1 from f $$,
  'the owner adds an option group to their item');
select lives_ok(
  $$ insert into public.options (group_id, name_ar, name_en, price_delta)
     values ('00000000-0000-4000-8000-0000000000a1', 'كبير', 'Large', 1000) $$,
  'and an option with an extra price');
select throws_ok(
  $$ insert into public.option_groups (item_id, name_ar, name_en) select other_item, 'تسلل', 'Sneaky' from f $$,
  '42501', null, 'not on another restaurant''s item');
select throws_ok(
  $$ insert into public.options (group_id, name_ar, name_en, price_delta)
     values ('00000000-0000-4000-8000-0000000000a1', 'غالي', 'Pricey', 60000) $$,
  '23514', null, 'extra prices stay within 500 EGP');
select throws_ok(
  $$ insert into public.options (group_id, name_ar, name_en) values ('00000000-0000-4000-8000-0000000000a1', ' ', 'Blank') $$,
  '23514', null, 'option names cannot be blank');
select throws_ok(
  $$ update public.option_groups set max_select = 16 where id = '00000000-0000-4000-8000-0000000000a1' $$,
  '23514', null, 'a group allows at most 15 picks');
reset role;

select pg_temp.act_as((select customer from f));
select is(
  (with u as (select 1 from public.option_groups where id = '00000000-0000-4000-8000-0000000000a1') select count(*)::int from u),
  1, 'customers can still read the options of an approved restaurant');
reset role;

select * from finish();
rollback;
