-- Keep RLS helper functions out of the exposed API schema (they were callable as /rest/v1/rpc/*).
-- Policies reference functions by OID, so moving them does not change any policy.
-- Flagged by the Supabase security advisor (lint 0028/0029).

create schema if not exists private;
grant usage on schema private to anon, authenticated;

alter function public.is_admin() set schema private;
alter function public.current_user_role() set schema private;
alter function public.owns_restaurant(uuid) set schema private;
alter function public.my_courier_id() set schema private;
alter function public.can_see_order(uuid) set schema private;

-- can_see_order calls the other helpers by name, so point it at their new schema
create or replace function private.can_see_order(p_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.orders o
    where o.id = p_order_id
      and (
        o.customer_id = auth.uid()
        or private.owns_restaurant(o.restaurant_id)
        or (o.courier_id is not null and o.courier_id = private.my_courier_id())
        or private.is_admin()
      )
  );
$$;

-- the signup trigger function is never called directly
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- transition_order (the one RPC clients use) now calls the helpers in private
create or replace function public.transition_order(
  p_order_id uuid,
  p_to public.order_status,
  p_payload jsonb default '{}'
)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role public.user_role;
  v_order public.orders;
  v_from public.order_status;
  v_prep integer;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select role into v_role from public.profiles where id = v_uid;
  if v_role is null then
    raise exception 'no profile' using errcode = '28000';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'order not found' using errcode = 'P0002';
  end if;
  v_from := v_order.status;

  -- the caller must be a participant with the right role (admins act on any order)
  if v_role = 'admin' then
    if not exists (select 1 from public.order_transitions where from_status = v_from and to_status = p_to) then
      raise exception 'transition % -> % is not allowed', v_from, p_to using errcode = 'P0001';
    end if;
  else
    if v_role = 'partner' and not private.owns_restaurant(v_order.restaurant_id) then
      raise exception 'not your restaurant' using errcode = '42501';
    elsif v_role = 'courier' and (v_order.courier_id is null or v_order.courier_id <> private.my_courier_id()) then
      raise exception 'not your delivery' using errcode = '42501';
    elsif v_role = 'customer' and v_order.customer_id <> v_uid then
      raise exception 'not your order' using errcode = '42501';
    end if;

    if not exists (
      select 1 from public.order_transitions
      where from_status = v_from and to_status = p_to and allowed_role = v_role
    ) then
      raise exception 'transition % -> % is not allowed for %', v_from, p_to, v_role using errcode = 'P0001';
    end if;
  end if;

  -- per-transition rules
  if p_to = 'accepted' then
    v_prep := coalesce((p_payload ->> 'prep_minutes')::integer, 0);
    if v_prep < 5 or v_prep > 90 then
      raise exception 'prep_minutes must be between 5 and 90' using errcode = '22023';
    end if;
    update public.orders
      set status = p_to, accepted_at = now(), prep_minutes = v_prep
      where id = p_order_id returning * into v_order;

  elsif p_to = 'preparing' then
    update public.orders set status = p_to where id = p_order_id returning * into v_order;

  elsif p_to = 'ready' then
    update public.orders set status = p_to, ready_at = now() where id = p_order_id returning * into v_order;

  elsif p_to = 'picked_up' then
    update public.orders set status = p_to, picked_up_at = now() where id = p_order_id returning * into v_order;

  elsif p_to = 'delivered' then
    if coalesce(p_payload ->> 'delivery_code', '') <> v_order.delivery_code then
      raise exception 'wrong delivery code' using errcode = '22023';
    end if;
    update public.orders set status = p_to, delivered_at = now() where id = p_order_id returning * into v_order;
    update public.couriers set active_order_id = null where id = v_order.courier_id;

  elsif p_to = 'cancelled' then
    if coalesce(btrim(p_payload ->> 'cancel_reason'), '') = '' then
      raise exception 'cancel_reason is required' using errcode = '22023';
    end if;
    update public.orders
      set status = p_to, cancelled_at = now(), cancel_reason = p_payload ->> 'cancel_reason'
      where id = p_order_id returning * into v_order;
    update public.couriers set active_order_id = null where active_order_id = p_order_id;
  end if;

  insert into public.order_events (order_id, from_status, to_status, actor_id, actor_role, meta)
  values (p_order_id, v_from, p_to, v_uid, v_role, p_payload - 'delivery_code');

  return v_order;
end;
$$;

