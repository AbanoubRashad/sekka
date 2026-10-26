-- place_order: the only way to create an order. Every price is recomputed from the database;
-- the client sends ids and quantities only.
-- Input:
--   { "restaurant_id": uuid, "address_id": uuid, "payment_method": "cash",
--     "items": [{ "menu_item_id": uuid, "quantity": 1-20, "option_ids": [uuid], "notes": text }],
--     "idempotency_key": text, "locale": "ar" | "en" }
-- Errors: 28000 not signed in · P0002 restaurant/item/address not found · P0001 closed or min order
--         22023 invalid input (options, quantities, outside the delivery zone) · 0A000 payment method not available yet

alter table public.order_items add column if not exists notes text;

create or replace function public.place_order(p_input jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_key text := nullif(btrim(p_input ->> 'idempotency_key'), '');
  v_locale text := coalesce(nullif(p_input ->> 'locale', ''), 'ar');
  v_method public.payment_method;
  v_existing public.orders;
  v_restaurant public.restaurants;
  v_zone public.zones;
  v_address public.addresses;
  v_line jsonb;
  v_item public.menu_items;
  v_qty integer;
  v_option_ids uuid[];
  v_unit integer;
  v_options jsonb;
  v_subtotal integer := 0;
  v_lines jsonb := '[]'::jsonb;
  v_km numeric;
  v_fee integer;
  v_order public.orders;
  v_group record;
  v_count integer;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  -- a retried request returns the order it already created
  if v_key is not null then
    select * into v_existing from public.orders where idempotency_key = v_key and customer_id = v_uid;
    if found then
      return jsonb_build_object('order_id', v_existing.id, 'number', v_existing.number, 'total', v_existing.total, 'duplicate', true);
    end if;
  end if;

  begin
    v_method := coalesce(p_input ->> 'payment_method', 'cash')::public.payment_method;
  exception when invalid_text_representation then
    raise exception 'unknown payment method' using errcode = '22023';
  end;
  if v_method <> 'cash' then
    raise exception 'only cash on delivery is available for now' using errcode = '0A000';
  end if;

  select * into v_restaurant from public.restaurants where id = (p_input ->> 'restaurant_id')::uuid;
  if not found or v_restaurant.status <> 'approved' then
    raise exception 'restaurant not available' using errcode = 'P0002';
  end if;
  if not v_restaurant.is_open or coalesce(v_restaurant.busy_until > now(), false) then
    raise exception 'restaurant is not taking orders right now' using errcode = 'P0001';
  end if;
  select * into v_zone from public.zones where id = v_restaurant.zone_id;

  select * into v_address from public.addresses
    where id = (p_input ->> 'address_id')::uuid and user_id = v_uid;
  if not found then
    raise exception 'address not found' using errcode = 'P0002';
  end if;
  if not extensions.st_covers(v_zone.area, v_address.location) then
    raise exception 'this address is outside the restaurant''s delivery area' using errcode = '22023';
  end if;

  if coalesce(jsonb_typeof(p_input -> 'items'), '') <> 'array' or jsonb_array_length(p_input -> 'items') = 0 then
    raise exception 'the cart is empty' using errcode = '22023';
  end if;

  for v_line in select * from jsonb_array_elements(p_input -> 'items') loop
    select * into v_item from public.menu_items
      where id = (v_line ->> 'menu_item_id')::uuid and restaurant_id = v_restaurant.id;
    if not found or not v_item.is_available then
      raise exception 'item % is not available', v_line ->> 'menu_item_id' using errcode = '22023';
    end if;

    v_qty := coalesce((v_line ->> 'quantity')::integer, 0);
    if v_qty < 1 or v_qty > 20 then
      raise exception 'quantity must be between 1 and 20' using errcode = '22023';
    end if;

    v_option_ids := coalesce(
      array(select jsonb_array_elements_text(coalesce(v_line -> 'option_ids', '[]'::jsonb))::uuid),
      '{}'
    );

    -- every chosen option must belong to this item
    select count(*) into v_count
      from public.options o join public.option_groups g on g.id = o.group_id
      where o.id = any (v_option_ids) and g.item_id = v_item.id;
    if v_count <> coalesce(array_length(v_option_ids, 1), 0) then
      raise exception 'invalid options for %', v_item.name_en using errcode = '22023';
    end if;

    -- and every group needs between min and max choices
    for v_group in
      select g.id, g.min_select, g.max_select,
             (select count(*) from public.options o where o.group_id = g.id and o.id = any (v_option_ids)) as chosen
      from public.option_groups g where g.item_id = v_item.id
    loop
      if v_group.chosen < v_group.min_select or v_group.chosen > v_group.max_select then
        raise exception 'option choice out of range for %', v_item.name_en using errcode = '22023';
      end if;
    end loop;

    select coalesce(sum(o.price_delta), 0)::integer,
           coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'name_ar', o.name_ar, 'name_en', o.name_en, 'price_delta', o.price_delta)), '[]'::jsonb)
      into v_unit, v_options
      from public.options o where o.id = any (v_option_ids);
    v_unit := v_item.price + v_unit;
    v_subtotal := v_subtotal + v_unit * v_qty;

    v_lines := v_lines || jsonb_build_object(
      'menu_item_id', v_item.id,
      'name', case when v_locale = 'en' then v_item.name_en else v_item.name_ar end,
      'unit', v_unit,
      'qty', v_qty,
      'options', v_options,
      'notes', left(nullif(btrim(v_line ->> 'notes'), ''), 140)
    );
  end loop;

  if v_subtotal < v_restaurant.min_order then
    raise exception 'below the minimum order' using errcode = 'P0001';
  end if;

  -- straight line x 1.3 approximates the road distance until OSRM is wired in
  v_km := ceil(extensions.st_distance(v_restaurant.location, v_address.location) / 1000.0 * 1.3);
  v_fee := v_zone.base_delivery_fee + v_zone.per_km_fee * greatest(v_km, 1)::integer;

  insert into public.orders (
    customer_id, restaurant_id, status, address_snapshot, dropoff, subtotal, delivery_fee, total,
    payment_method, payment_status, delivery_code, idempotency_key
  ) values (
    v_uid, v_restaurant.id, 'placed',
    jsonb_build_object('label', v_address.label, 'building', v_address.building, 'floor', v_address.floor,
                       'apartment', v_address.apartment, 'landmark', v_address.landmark),
    v_address.location, v_subtotal, v_fee, v_subtotal + v_fee,
    v_method, 'pending', lpad((floor(random() * 10000))::integer::text, 4, '0'), v_key
  ) returning * into v_order;

  insert into public.order_items (order_id, menu_item_id, name_snapshot, unit_price_snapshot, quantity, options_snapshot, line_total, notes)
  select v_order.id, (l ->> 'menu_item_id')::uuid, l ->> 'name', (l ->> 'unit')::integer, (l ->> 'qty')::integer,
         l -> 'options', (l ->> 'unit')::integer * (l ->> 'qty')::integer, l ->> 'notes'
  from jsonb_array_elements(v_lines) l;

  insert into public.order_events (order_id, from_status, to_status, actor_id, actor_role)
  values (v_order.id, null, 'placed', v_uid, 'customer');

  return jsonb_build_object('order_id', v_order.id, 'number', v_order.number, 'total', v_order.total, 'duplicate', false);
end;
$$;

revoke all on function public.place_order(jsonb) from public, anon;
grant execute on function public.place_order(jsonb) to authenticated;
