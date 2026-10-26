-- Admin approvals and zone settings.
-- restaurants.status is outside the column grants (owners must not approve themselves), so admins
-- change it through this function. Zones are edited directly: "zones: admin manages" already
-- limits writes to admins; the checks below keep fees sane.

create or replace function public.admin_set_restaurant_status(
  p_restaurant_id uuid,
  p_status public.restaurant_status
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  update public.restaurants set status = p_status, updated_at = now() where id = p_restaurant_id;
  if not found then
    raise exception 'restaurant not found' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.admin_set_restaurant_status(uuid, public.restaurant_status) from public, anon;
grant execute on function public.admin_set_restaurant_status(uuid, public.restaurant_status) to authenticated;

-- Fees are piasters: at most 200 EGP base and 50 EGP per km.
alter table public.zones
  add constraint zones_base_fee_range check (base_delivery_fee <= 20000),
  add constraint zones_per_km_fee_range check (per_km_fee <= 5000);

-- Admins edit names, fees and on/off; the shape and slug stay as seeded (the site mirrors them).
revoke update on public.zones from authenticated, anon;
grant update (name_ar, name_en, base_delivery_fee, per_km_fee, is_active, updated_at) on public.zones to authenticated;

-- A switched-off zone takes no new orders (add_address already refuses new addresses there).
-- Patched like 000009/000010 so the rest of place_order stays as it is.
do $$
declare
  v_def text := pg_get_functiondef('public.place_order(jsonb)'::regprocedure);
  v_line text := E'  select * into v_zone from public.zones where id = v_restaurant.zone_id;\n';
begin
  if position(v_line in v_def) = 0 then
    raise exception 'place_order body changed; update this migration';
  end if;
  v_def := replace(v_def, v_line, v_line
    || E'  if not v_zone.is_active then\n'
    || E'    raise exception ''restaurant is not taking orders right now'' using errcode = ''P0001'';\n'
    || E'  end if;\n');
  execute v_def;
end $$;
