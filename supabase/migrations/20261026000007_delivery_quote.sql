-- delivery_quote: the exact delivery fee for a restaurant + one of the user's addresses, shown at checkout
-- before the order is placed. Same formula as place_order (tested to stay equal in 02_place_order).
create or replace function public.delivery_quote(p_restaurant_id uuid, p_address_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_restaurant public.restaurants;
  v_zone public.zones;
  v_address public.addresses;
  v_km numeric;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select * into v_restaurant from public.restaurants where id = p_restaurant_id and status = 'approved';
  select * into v_address from public.addresses where id = p_address_id and user_id = auth.uid();
  if v_restaurant.id is null or v_address.id is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  select * into v_zone from public.zones where id = v_restaurant.zone_id;
  v_km := ceil(extensions.st_distance(v_restaurant.location, v_address.location) / 1000.0 * 1.3);
  return jsonb_build_object(
    'in_zone', extensions.st_covers(v_zone.area, v_address.location),
    'fee', v_zone.base_delivery_fee + v_zone.per_km_fee * greatest(v_km, 1)::integer
  );
end;
$$;

revoke all on function public.delivery_quote(uuid, uuid) from public, anon;
grant execute on function public.delivery_quote(uuid, uuid) to authenticated;
