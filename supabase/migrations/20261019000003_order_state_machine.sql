-- Order state machine, enforced in the database.
-- Clients never update orders.status directly; they call transition_order().

create table public.order_transitions (
  from_status public.order_status not null,
  to_status public.order_status not null,
  allowed_role public.user_role not null,
  primary key (from_status, to_status, allowed_role)
);
alter table public.order_transitions enable row level security;
create policy "order_transitions: public read" on public.order_transitions
  for select to anon, authenticated using (true);

insert into public.order_transitions (from_status, to_status, allowed_role) values
  ('placed', 'accepted', 'partner'),
  ('placed', 'cancelled', 'partner'),
  ('placed', 'cancelled', 'customer'),
  ('accepted', 'preparing', 'partner'),
  ('accepted', 'cancelled', 'partner'),
  ('preparing', 'ready', 'partner'),
  ('preparing', 'cancelled', 'partner'),
  ('ready', 'picked_up', 'courier'),
  ('picked_up', 'delivered', 'courier');
-- admins may perform any transition listed above (checked in the function)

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
    if v_role = 'partner' and not public.owns_restaurant(v_order.restaurant_id) then
      raise exception 'not your restaurant' using errcode = '42501';
    elsif v_role = 'courier' and (v_order.courier_id is null or v_order.courier_id <> public.my_courier_id()) then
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

revoke all on function public.transition_order(uuid, public.order_status, jsonb) from public, anon;
grant execute on function public.transition_order(uuid, public.order_status, jsonb) to authenticated;

-- Restaurants have 3 minutes to accept a new order; afterwards it is cancelled automatically.
create or replace function public.cancel_stale_orders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  with stale as (
    update public.orders
      set status = 'cancelled', cancelled_at = now(), cancel_reason = 'restaurant_timeout'
      where status = 'placed'
        and placed_at < now() - interval '3 minutes'
        -- only orders the restaurant could see: cash, or card/wallet already paid
        and (payment_method = 'cash' or payment_status = 'paid')
      returning id
  )
  insert into public.order_events (order_id, from_status, to_status, meta)
  select id, 'placed', 'cancelled', '{"cancel_reason":"restaurant_timeout"}'::jsonb from stale;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.cancel_stale_orders() from public, anon, authenticated;

select cron.schedule('cancel-stale-orders', '* * * * *', 'select public.cancel_stale_orders()');
