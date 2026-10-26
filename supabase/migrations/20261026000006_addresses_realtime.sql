-- add_address: saves an address for the signed-in user. Without coordinates (no map picker yet)
-- the point is the centre of the chosen zone, so place_order's zone check still applies.
create or replace function public.add_address(p_input jsonb)
returns public.addresses
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_point extensions.geography;
  v_row public.addresses;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if coalesce(btrim(p_input ->> 'label'), '') = '' then
    raise exception 'label is required' using errcode = '22023';
  end if;

  if p_input ? 'lat' and p_input ? 'lng' then
    v_point := extensions.st_setsrid(
      extensions.st_makepoint((p_input ->> 'lng')::float8, (p_input ->> 'lat')::float8), 4326
    )::extensions.geography;
  else
    select extensions.st_centroid(z.area::extensions.geometry)::extensions.geography into v_point
      from public.zones z where z.slug = p_input ->> 'zone_slug' and z.is_active;
    if v_point is null then
      raise exception 'unknown area' using errcode = '22023';
    end if;
  end if;

  insert into public.addresses (user_id, label, location, building, floor, apartment, landmark, is_default)
  values (
    v_uid,
    left(btrim(p_input ->> 'label'), 40),
    v_point,
    left(nullif(btrim(p_input ->> 'building'), ''), 120),
    left(nullif(btrim(p_input ->> 'floor'), ''), 20),
    left(nullif(btrim(p_input ->> 'apartment'), ''), 20),
    left(nullif(btrim(p_input ->> 'landmark'), ''), 120),
    not exists (select 1 from public.addresses a where a.user_id = v_uid)
  )
  returning * into v_row;
  return v_row;
end;
$$;

revoke all on function public.add_address(jsonb) from public, anon;
grant execute on function public.add_address(jsonb) to authenticated;

-- Live order updates: the customer's order page and the partner board subscribe to these
-- (Realtime still applies RLS, so everyone only receives rows they can read).
alter publication supabase_realtime add table public.orders, public.order_events;
