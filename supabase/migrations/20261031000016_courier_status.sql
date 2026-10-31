-- Courier approval: only approved couriers can go online, see open orders or claim one.
-- Existing couriers are approved (the column is added with that default); new ones start pending.

create type public.courier_status as enum ('pending', 'approved', 'suspended');

alter table public.couriers add column status public.courier_status not null default 'approved';
alter table public.couriers alter column status set default 'pending';

-- is_online is the one column couriers may update themselves; this keeps it off unless approved.
create or replace function private.courier_online_check()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_online and new.status <> 'approved' then
    raise exception 'courier is not approved' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger couriers_online_check
  before insert or update of is_online, status on public.couriers
  for each row execute function private.courier_online_check();

-- Admins approve or suspend; suspending also takes the courier offline (a running delivery still finishes).
create or replace function public.admin_set_courier_status(p_courier_id uuid, p_status public.courier_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  update public.couriers
  set status = p_status,
      is_online = case when p_status = 'approved' then is_online else false end,
      updated_at = now()
  where id = p_courier_id;
  if not found then
    raise exception 'courier not found' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.admin_set_courier_status(uuid, public.courier_status) from public, anon;
grant execute on function public.admin_set_courier_status(uuid, public.courier_status) to authenticated;

-- available_orders / claim_order: patched like 000009 so the rest of each body stays as it is.
do $$
declare
  v_def text := pg_get_functiondef('public.available_orders()'::regprocedure);
  v_line text := '  if not v_courier.is_online or v_courier.active_order_id is not null then';
begin
  if position(v_line in v_def) = 0 then
    raise exception 'available_orders body changed; update this migration';
  end if;
  execute replace(v_def, v_line,
    '  if v_courier.status <> ''approved'' or not v_courier.is_online or v_courier.active_order_id is not null then');
end $$;

do $$
declare
  v_def text := pg_get_functiondef('public.claim_order(uuid)'::regprocedure);
  v_line text := E'  if not v_courier.is_online then\n';
begin
  if position(v_line in v_def) = 0 then
    raise exception 'claim_order body changed; update this migration';
  end if;
  execute replace(v_def, v_line,
    E'  if v_courier.status <> ''approved'' then\n'
    || E'    raise exception ''courier is not approved'' using errcode = ''42501'';\n'
    || E'  end if;\n'
    || v_line);
end $$;
