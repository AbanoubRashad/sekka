-- Opening hours are enforced: a restaurant takes orders only when it is
-- approved, switched on, not paused (busy_until) and inside today's hours in
-- Cairo time. A row with opens_at = closes_at means open all day; closes_at
-- earlier than opens_at means the window runs past midnight.
-- The demo restaurant (koshary-beit-el-omda) is open 24/7 so the portfolio
-- demo works at any hour.

create or replace function public.restaurant_open_now(p_restaurant_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_r public.restaurants;
  v_time time := (now() at time zone 'Africa/Cairo')::time;
  v_dow integer := extract(dow from now() at time zone 'Africa/Cairo')::integer;
  v_prev integer := (extract(dow from now() at time zone 'Africa/Cairo')::integer + 6) % 7;
begin
  select * into v_r from public.restaurants where id = p_restaurant_id;
  if not found or v_r.status <> 'approved' then
    return false;
  end if;
  if not v_r.is_open or coalesce(v_r.busy_until > now(), false) then
    return false;
  end if;
  if not exists (select 1 from public.opening_hours h where h.restaurant_id = p_restaurant_id) then
    return true;
  end if;
  return exists (
    select 1 from public.opening_hours h
    where h.restaurant_id = p_restaurant_id
      and (
        (h.weekday = v_dow and (
          h.opens_at = h.closes_at
          or (h.opens_at < h.closes_at and v_time >= h.opens_at and v_time < h.closes_at)
          or (h.opens_at > h.closes_at and v_time >= h.opens_at)
        ))
        or (h.weekday = v_prev and h.opens_at > h.closes_at and v_time < h.closes_at)
      )
  );
end;
$$;
revoke execute on function public.restaurant_open_now(uuid) from public;
grant execute on function public.restaurant_open_now(uuid) to anon, authenticated;

-- place_order: use the same rule.
do $$
declare
  v_def text := pg_get_functiondef('public.place_order(jsonb)'::regprocedure);
begin
  v_def := replace(
    v_def,
    'if not v_restaurant.is_open or coalesce(v_restaurant.busy_until > now(), false) then',
    'if not public.restaurant_open_now(v_restaurant.id) then'
  );
  if position('restaurant_open_now' in v_def) = 0 then
    raise exception 'place_order body changed; update this migration';
  end if;
  execute v_def;
end $$;

-- Demo restaurant: open all day, every day.
update public.opening_hours h
set opens_at = '00:00', closes_at = '00:00'
from public.restaurants r
where r.id = h.restaurant_id and r.slug = 'koshary-beit-el-omda';
