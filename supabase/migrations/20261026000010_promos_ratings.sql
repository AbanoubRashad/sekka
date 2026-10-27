-- Promo codes and ratings.
-- 1. private.apply_promo: one rule set for the checkout preview and place_order. It locks the promo row,
--    so two orders racing for the last use of a code are serialised.
-- 2. check_promo: preview for the checkout (the client's subtotal is only used for display;
--    place_order recomputes everything).
-- 3. place_order accepts "promo_code" and stores discount + promo_code_id.
-- 4. rate_order: the only way to rate (once, delivered orders, own orders). Keeps restaurant and courier
--    averages up to date.
-- Promo errors use 22023 with a message starting with "promo".

-- ---------- promo rules ----------
create or replace function private.apply_promo(p_code text, p_uid uuid, p_subtotal integer, p_fee integer)
returns table (promo_id uuid, code text, kind public.promo_kind, discount integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_promo public.promo_codes;
  v_used integer;
begin
  select * into v_promo from public.promo_codes p
    where p.code = upper(btrim(p_code))
    for update;
  if not found or v_promo.starts_at > now() then
    raise exception 'promo code not found' using errcode = '22023';
  end if;
  if v_promo.expires_at is not null and v_promo.expires_at <= now() then
    raise exception 'promo code expired' using errcode = '22023';
  end if;
  if p_subtotal < v_promo.min_subtotal then
    raise exception 'promo code needs a bigger order' using errcode = '22023';
  end if;

  -- cancelled orders give the use back
  if v_promo.max_uses is not null then
    select count(*) into v_used from public.orders o
      where o.promo_code_id = v_promo.id and o.status <> 'cancelled';
    if v_used >= v_promo.max_uses then
      raise exception 'promo code used up' using errcode = '22023';
    end if;
  end if;
  select count(*) into v_used from public.orders o
    where o.promo_code_id = v_promo.id and o.customer_id = p_uid and o.status <> 'cancelled';
  if v_used >= v_promo.per_user_limit then
    raise exception 'promo code used up' using errcode = '22023';
  end if;

  promo_id := v_promo.id;
  code := v_promo.code;
  kind := v_promo.kind;
  discount := case v_promo.kind
    when 'percent' then least(p_subtotal, floor(p_subtotal * v_promo.value / 100.0)::integer)
    when 'fixed' then least(p_subtotal, v_promo.value)
    when 'free_delivery' then p_fee
  end;
  return next;
end;
$$;

revoke all on function private.apply_promo(text, uuid, integer, integer) from public, anon, authenticated;

-- ---------- checkout preview ----------
create or replace function public.check_promo(p_code text, p_subtotal integer, p_delivery_fee integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row record;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select * into v_row from private.apply_promo(p_code, v_uid, greatest(p_subtotal, 0), greatest(p_delivery_fee, 0));
  return jsonb_build_object('code', v_row.code, 'kind', v_row.kind, 'discount', v_row.discount);
end;
$$;

revoke all on function public.check_promo(text, integer, integer) from public, anon;
grant execute on function public.check_promo(text, integer, integer) to authenticated;

-- ---------- place_order: apply the promo (patched like 000009, so the rest of the body stays as is) ----------
do $$
declare
  v_def text := pg_get_functiondef('public.place_order(jsonb)'::regprocedure);
  v_before text;
begin
  v_before := v_def;
  v_def := replace(v_def,
    E'  v_count integer;\nbegin',
    E'  v_count integer;\n  v_promo_id uuid;\n  v_discount integer := 0;\nbegin');
  v_def := replace(v_def,
    E'  v_fee := v_zone.base_delivery_fee + v_zone.per_km_fee * greatest(v_km, 1)::integer;\n',
    E'  v_fee := v_zone.base_delivery_fee + v_zone.per_km_fee * greatest(v_km, 1)::integer;\n\n'
    || E'  if nullif(btrim(p_input ->> ''promo_code''), '''') is not null then\n'
    || E'    select a.promo_id, a.discount into v_promo_id, v_discount\n'
    || E'      from private.apply_promo(p_input ->> ''promo_code'', v_uid, v_subtotal, v_fee) a;\n'
    || E'  end if;\n');
  v_def := replace(v_def,
    'payment_method, payment_status, delivery_code, idempotency_key',
    'payment_method, payment_status, delivery_code, idempotency_key, discount, promo_code_id');
  v_def := replace(v_def,
    'v_address.location, v_subtotal, v_fee, v_subtotal + v_fee,',
    'v_address.location, v_subtotal, v_fee, v_subtotal + v_fee - v_discount,');
  v_def := replace(v_def,
    E'4, ''0''), v_key\n',
    E'4, ''0''), v_key, v_discount, v_promo_id\n');
  if (length(v_def) - length(replace(v_def, 'v_discount', ''))) / length('v_discount') <> 4 then
    raise exception 'place_order body changed; update this migration';
  end if;
  execute v_def;
end $$;

-- ---------- ratings ----------
alter table public.couriers add column if not exists rating_count integer not null default 0;

-- Ratings are written by rate_order only (it also updates the averages). Without the table grant
-- the old insert policy can never apply, so it is left in place.
revoke insert, update, delete on public.ratings from authenticated, anon;

create or replace function private.refresh_courier_rating(p_courier_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.couriers c
  set rating_avg = coalesce(s.avg, 0), rating_count = s.n
  from (
    select round(avg(r.courier_stars), 1) as avg, count(r.courier_stars)::integer as n
    from public.ratings r join public.orders o on o.id = r.order_id
    where o.courier_id = p_courier_id
  ) s
  where c.id = p_courier_id;
$$;

revoke all on function private.refresh_courier_rating(uuid) from public, anon, authenticated;

create or replace function public.rate_order(
  p_order_id uuid,
  p_restaurant_stars integer,
  p_courier_stars integer default null,
  p_comment text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select * into v_order from public.orders where id = p_order_id and customer_id = auth.uid();
  if not found then
    raise exception 'order not found' using errcode = 'P0002';
  end if;
  if v_order.status <> 'delivered' then
    raise exception 'only delivered orders can be rated' using errcode = 'P0001';
  end if;
  if p_restaurant_stars is null or p_restaurant_stars not between 1 and 5
     or (p_courier_stars is not null and p_courier_stars not between 1 and 5) then
    raise exception 'stars must be between 1 and 5' using errcode = '22023';
  end if;

  insert into public.ratings (order_id, restaurant_stars, courier_stars, comment)
  values (
    v_order.id,
    p_restaurant_stars,
    case when v_order.courier_id is null then null else p_courier_stars end,
    left(nullif(btrim(p_comment), ''), 500)
  );

  -- seeded restaurants carry a long history, so their average moves incrementally
  update public.restaurants
  set rating_avg = round((rating_avg * rating_count + p_restaurant_stars) / (rating_count + 1.0), 1),
      rating_count = rating_count + 1
  where id = v_order.restaurant_id;

  if v_order.courier_id is not null and p_courier_stars is not null then
    perform private.refresh_courier_rating(v_order.courier_id);
  end if;
exception
  when unique_violation then
    raise exception 'this order is already rated' using errcode = '23505';
end;
$$;

revoke all on function public.rate_order(uuid, integer, integer, text) from public, anon;
grant execute on function public.rate_order(uuid, integer, integer, text) to authenticated;

-- couriers already rated in the seed
select private.refresh_courier_rating(c.id) from public.couriers c;
