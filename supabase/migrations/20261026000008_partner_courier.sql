-- Phase 2 + 3: partner and courier operations.
--
-- 1. Column-level write rights. RLS decides which ROWS a user may update; the
--    grants below decide which COLUMNS. Owners can open/close their restaurant
--    but not approve it or change its rating; couriers can go online/offline but
--    not touch their rating or active order.
-- 2. The delivery code is readable only by the customer (via RPC), so a courier
--    can't mark an order delivered without being handed the code.
-- 3. Dispatch: online couriers see unassigned orders and claim one atomically.
-- 4. Location: couriers report their position; participants of the order can
--    read the trail (and get it over Realtime).

-- 1. column-level updates ------------------------------------------------------
revoke update on public.restaurants from anon, authenticated;
grant update (is_open, busy_until, avg_prep_minutes) on public.restaurants to authenticated;

revoke update on public.couriers from anon, authenticated;
grant update (is_online) on public.couriers to authenticated;

-- 2. delivery code lives in its own locked table --------------------------------
-- (Column privileges on `orders` would also hide it, but they break Realtime's
-- row checks, so the code moves out instead.)
create table if not exists public.order_secrets (
  order_id uuid primary key references public.orders (id) on delete cascade deferrable initially deferred,
  delivery_code char(4) not null
);
alter table public.order_secrets enable row level security;
revoke all on public.order_secrets from anon, authenticated;

insert into public.order_secrets (order_id, delivery_code)
select id, delivery_code from public.orders where delivery_code is not null
on conflict (order_id) do nothing;

alter table public.orders alter column delivery_code drop not null;
update public.orders set delivery_code = null where delivery_code is not null;

-- Whatever writes orders.delivery_code (place_order today) gets it moved.
create or replace function private.stash_delivery_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.delivery_code is not null then
    insert into public.order_secrets (order_id, delivery_code) values (new.id, new.delivery_code)
    on conflict (order_id) do update set delivery_code = excluded.delivery_code;
    new.delivery_code := null;
  end if;
  return new;
end;
$$;
drop trigger if exists orders_stash_delivery_code on public.orders;
create trigger orders_stash_delivery_code
  before insert or update of delivery_code on public.orders
  for each row execute function private.stash_delivery_code();

-- transition_order compared against orders.delivery_code; point it at the secret.
do $$
declare
  v_def text := pg_get_functiondef('public.transition_order(uuid, public.order_status, jsonb)'::regprocedure);
begin
  v_def := replace(
    v_def,
    $r$coalesce(p_payload ->> 'delivery_code', '') <> v_order.delivery_code$r$,
    $r$coalesce(p_payload ->> 'delivery_code', '') is distinct from (select s.delivery_code::text from public.order_secrets s where s.order_id = v_order.id)$r$
  );
  if position('order_secrets' in v_def) = 0 then
    raise exception 'transition_order body changed; update this migration';
  end if;
  execute v_def;
end $$;

create or replace function public.order_delivery_code(p_order_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select s.delivery_code::text
  from public.order_secrets s
  join public.orders o on o.id = s.order_id
  where s.order_id = p_order_id and o.customer_id = auth.uid();
$$;
revoke execute on function public.order_delivery_code(uuid) from public, anon;
grant execute on function public.order_delivery_code(uuid) to authenticated;

-- 3. dispatch ------------------------------------------------------------------
create or replace function private.courier_payout(p_delivery_fee integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select greatest(1000, round(p_delivery_fee * 0.8)::integer);
$$;

/** Unassigned orders an online, free courier can take, nearest pickup first. */
create or replace function public.available_orders()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_courier public.couriers;
begin
  select * into v_courier from public.couriers where user_id = auth.uid();
  if not found then
    raise exception 'not a courier' using errcode = '42501';
  end if;
  if not v_courier.is_online or v_courier.active_order_id is not null then
    return '[]'::jsonb;
  end if;

  return coalesce((
    select jsonb_agg(row_to_json(x)::jsonb order by x.pickup_m nulls last, x.placed_at)
    from (
      select
        o.id, o.number, o.status, o.placed_at, o.ready_at, o.total, o.payment_method,
        private.courier_payout(o.delivery_fee) as payout,
        r.name_ar as restaurant_ar, r.name_en as restaurant_en,
        z.name_ar as zone_ar, z.name_en as zone_en,
        extensions.st_y(r.location::extensions.geometry) as pickup_lat,
        extensions.st_x(r.location::extensions.geometry) as pickup_lng,
        extensions.st_y(o.dropoff::extensions.geometry) as dropoff_lat,
        extensions.st_x(o.dropoff::extensions.geometry) as dropoff_lng,
        round(extensions.st_distance(r.location, o.dropoff))::integer as trip_m,
        case when v_courier.last_location is null then null
             else round(extensions.st_distance(v_courier.last_location, r.location))::integer end as pickup_m,
        (select coalesce(sum(i.quantity), 0) from public.order_items i where i.order_id = o.id)::integer as items
      from public.orders o
      join public.restaurants r on r.id = o.restaurant_id
      left join public.zones z on z.id = r.zone_id
      where o.courier_id is null
        and o.status in ('accepted', 'preparing', 'ready')
        and o.placed_at > now() - interval '6 hours'
    ) x
  ), '[]'::jsonb);
end;
$$;
revoke execute on function public.available_orders() from public, anon;
grant execute on function public.available_orders() to authenticated;

/** Take an order. Only one courier wins; the loser gets P0001 "already taken". */
create or replace function public.claim_order(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_courier public.couriers;
  v_order public.orders;
  v_restaurant public.restaurants;
begin
  select * into v_courier from public.couriers where user_id = auth.uid() for update;
  if not found then
    raise exception 'not a courier' using errcode = '42501';
  end if;
  if not v_courier.is_online then
    raise exception 'go online first' using errcode = 'P0001';
  end if;
  if v_courier.active_order_id is not null then
    raise exception 'finish your current delivery first' using errcode = 'P0001';
  end if;

  update public.orders
    set courier_id = v_courier.id
    where id = p_order_id and courier_id is null and status in ('accepted', 'preparing', 'ready')
    returning * into v_order;
  if not found then
    raise exception 'order already taken' using errcode = 'P0001';
  end if;

  select * into v_restaurant from public.restaurants where id = v_order.restaurant_id;
  update public.couriers set active_order_id = v_order.id where id = v_courier.id;
  insert into public.courier_offers (order_id, courier_id, status, payout, distance_m, expires_at, responded_at)
  values (
    v_order.id, v_courier.id, 'accepted', private.courier_payout(v_order.delivery_fee),
    round(extensions.st_distance(v_restaurant.location, v_order.dropoff))::integer, now(), now()
  );

  return jsonb_build_object('order_id', v_order.id, 'number', v_order.number);
end;
$$;
revoke execute on function public.claim_order(uuid) from public, anon;
grant execute on function public.claim_order(uuid) to authenticated;

-- 4. location ------------------------------------------------------------------
create or replace function public.report_location(
  p_lat double precision, p_lng double precision, p_heading real default null, p_speed real default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_courier public.couriers;
  v_point extensions.geography;
begin
  if p_lat not between 22 and 32 or p_lng not between 24 and 37 then
    raise exception 'location outside Egypt' using errcode = '22023';
  end if;
  select * into v_courier from public.couriers where user_id = auth.uid();
  if not found then
    raise exception 'not a courier' using errcode = '42501';
  end if;
  v_point := extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography;
  update public.couriers set last_location = v_point, last_seen_at = now() where id = v_courier.id;
  insert into public.courier_locations (courier_id, order_id, location, heading, speed)
  values (v_courier.id, v_courier.active_order_id, v_point, p_heading, p_speed);
end;
$$;
revoke execute on function public.report_location(double precision, double precision, real, real) from public, anon;
grant execute on function public.report_location(double precision, double precision, real, real) to authenticated;

drop policy if exists "courier_locations: courier and admin read" on public.courier_locations;
create policy "courier_locations: participants read" on public.courier_locations
  for select to authenticated
  using (
    courier_id = private.my_courier_id()
    or private.is_admin()
    or (order_id is not null and private.can_see_order(order_id))
  );

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'courier_locations'
  ) then
    alter publication supabase_realtime add table public.courier_locations;
  end if;
end $$;

/** Map data for an order page: pickup, drop-off, courier and their last position. */
create or replace function public.order_tracking(p_order_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_restaurant public.restaurants;
  v_courier public.couriers;
  v_name text;
  v_lat double precision;
  v_lng double precision;
  v_heading real;
  v_at timestamptz;
begin
  if not private.can_see_order(p_order_id) then
    raise exception 'order not found' using errcode = 'P0002';
  end if;
  select * into v_order from public.orders where id = p_order_id;
  select * into v_restaurant from public.restaurants where id = v_order.restaurant_id;

  if v_order.courier_id is not null then
    select * into v_courier from public.couriers where id = v_order.courier_id;
    select full_name into v_name from public.profiles where id = v_courier.user_id;
    select extensions.st_y(l.location::extensions.geometry),
           extensions.st_x(l.location::extensions.geometry), l.heading, l.recorded_at
      into v_lat, v_lng, v_heading, v_at
      from public.courier_locations l
      where l.order_id = p_order_id
      order by l.recorded_at desc
      limit 1;
  end if;

  return jsonb_build_object(
    'pickup', jsonb_build_object(
      'lat', extensions.st_y(v_restaurant.location::extensions.geometry),
      'lng', extensions.st_x(v_restaurant.location::extensions.geometry),
      'name_ar', v_restaurant.name_ar, 'name_en', v_restaurant.name_en
    ),
    'dropoff', jsonb_build_object(
      'lat', extensions.st_y(v_order.dropoff::extensions.geometry),
      'lng', extensions.st_x(v_order.dropoff::extensions.geometry)
    ),
    'courier', case when v_courier.id is null then null else jsonb_build_object(
      'name', coalesce(v_name, ''), 'vehicle', v_courier.vehicle, 'plate', v_courier.plate,
      'lat', v_lat, 'lng', v_lng, 'heading', v_heading, 'at', v_at
    ) end
  );
end;
$$;
revoke execute on function public.order_tracking(uuid) from public, anon;
grant execute on function public.order_tracking(uuid) to authenticated;
