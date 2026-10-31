-- pgTAP: owners can see their own menu photos in storage (000015). Storage's remove() needs this
-- SELECT policy to find the rows it deletes; without it replaced photos stayed in the bucket.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(3);

create temp table f as
select
  (select id from auth.users where email = 'partner@sekka.demo') as partner,
  (select id from auth.users where email = 'customer@sekka.demo') as customer,
  (select id from public.restaurants where slug = 'koshary-beit-el-omda') as own_restaurant,
  (select id from public.restaurants where owner_id <> (select id from auth.users where email = 'partner@sekka.demo') limit 1) as other_restaurant;
grant select on f to anon, authenticated;

insert into storage.objects (bucket_id, name)
select 'menu-images', own_restaurant || '/pgtap-own.webp' from f
union all
select 'menu-images', other_restaurant || '/pgtap-other.webp' from f;

create or replace function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
end;
$$;

select pg_temp.act_as((select partner from f));
select is((select count(*)::int from storage.objects where name like '%/pgtap-own.webp'), 1, 'the owner sees their photo');
select is((select count(*)::int from storage.objects where name like '%/pgtap-other.webp'), 0, 'but not another restaurant''s');
reset role;

select pg_temp.act_as((select customer from f));
select is((select count(*)::int from storage.objects where name like '%/pgtap-%'), 0, 'customers list nothing');
reset role;

select * from finish();
rollback;
