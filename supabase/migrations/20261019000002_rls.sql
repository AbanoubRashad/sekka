-- Row Level Security: every table is locked down; each role sees only its own data.
-- Privileged writes (placing orders, status changes, dispatch) go through SECURITY DEFINER functions.

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'addresses', 'zones', 'restaurants', 'opening_hours', 'menu_categories', 'menu_items',
    'option_groups', 'options', 'couriers', 'promo_codes', 'orders', 'order_items', 'order_events',
    'courier_offers', 'courier_locations', 'payments', 'ratings'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;

-- helper: is the current user the owner of this restaurant?
create or replace function public.owns_restaurant(p_restaurant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.restaurants r where r.id = p_restaurant_id and r.owner_id = auth.uid()
  );
$$;

-- helper: the current user's courier id (null if not a courier)
create or replace function public.my_courier_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.couriers where user_id = auth.uid();
$$;

-- helper: can the current user see this order?
create or replace function public.can_see_order(p_order_id uuid)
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
        or public.owns_restaurant(o.restaurant_id)
        or (o.courier_id is not null and o.courier_id = public.my_courier_id())
        or public.is_admin()
      )
  );
$$;

-- ---------- profiles ----------
create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles: admin manages" on public.profiles
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
-- users may edit their name, phone and locale, never their role
revoke update on public.profiles from authenticated, anon;
grant update (full_name, phone, locale) on public.profiles to authenticated;

-- ---------- addresses ----------
create policy "addresses: owner manages" on public.addresses
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- public catalogue (readable by guests for browsing + SEO) ----------
create policy "zones: public read active" on public.zones
  for select to anon, authenticated using (is_active or public.is_admin());
create policy "zones: admin manages" on public.zones
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "restaurants: public read approved" on public.restaurants
  for select to anon, authenticated
  using (status = 'approved' or owner_id = auth.uid() or public.is_admin());
create policy "restaurants: owner updates" on public.restaurants
  for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "restaurants: admin manages" on public.restaurants
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
-- owners cannot change status, owner or ratings themselves
revoke update on public.restaurants from authenticated, anon;
grant update (name_ar, name_en, cuisine_tags, logo_path, cover_path, avg_prep_minutes, min_order, is_open, busy_until)
  on public.restaurants to authenticated;

create policy "opening_hours: public read" on public.opening_hours
  for select to anon, authenticated using (
    exists (select 1 from public.restaurants r where r.id = restaurant_id and (r.status = 'approved' or r.owner_id = auth.uid()))
    or public.is_admin()
  );
create policy "opening_hours: owner manages" on public.opening_hours
  for all to authenticated using (public.owns_restaurant(restaurant_id) or public.is_admin())
  with check (public.owns_restaurant(restaurant_id) or public.is_admin());

create policy "menu_categories: public read" on public.menu_categories
  for select to anon, authenticated using (
    exists (select 1 from public.restaurants r where r.id = restaurant_id and (r.status = 'approved' or r.owner_id = auth.uid()))
    or public.is_admin()
  );
create policy "menu_categories: owner manages" on public.menu_categories
  for all to authenticated using (public.owns_restaurant(restaurant_id) or public.is_admin())
  with check (public.owns_restaurant(restaurant_id) or public.is_admin());

create policy "menu_items: public read" on public.menu_items
  for select to anon, authenticated using (
    exists (select 1 from public.restaurants r where r.id = restaurant_id and (r.status = 'approved' or r.owner_id = auth.uid()))
    or public.is_admin()
  );
create policy "menu_items: owner manages" on public.menu_items
  for all to authenticated using (public.owns_restaurant(restaurant_id) or public.is_admin())
  with check (public.owns_restaurant(restaurant_id) or public.is_admin());

create policy "option_groups: public read" on public.option_groups
  for select to anon, authenticated using (
    exists (
      select 1 from public.menu_items i join public.restaurants r on r.id = i.restaurant_id
      where i.id = item_id and (r.status = 'approved' or r.owner_id = auth.uid())
    ) or public.is_admin()
  );
create policy "option_groups: owner manages" on public.option_groups
  for all to authenticated using (
    exists (select 1 from public.menu_items i where i.id = item_id and public.owns_restaurant(i.restaurant_id))
    or public.is_admin()
  ) with check (
    exists (select 1 from public.menu_items i where i.id = item_id and public.owns_restaurant(i.restaurant_id))
    or public.is_admin()
  );

create policy "options: public read" on public.options
  for select to anon, authenticated using (
    exists (
      select 1 from public.option_groups g
      join public.menu_items i on i.id = g.item_id
      join public.restaurants r on r.id = i.restaurant_id
      where g.id = group_id and (r.status = 'approved' or r.owner_id = auth.uid())
    ) or public.is_admin()
  );
create policy "options: owner manages" on public.options
  for all to authenticated using (
    exists (
      select 1 from public.option_groups g join public.menu_items i on i.id = g.item_id
      where g.id = group_id and public.owns_restaurant(i.restaurant_id)
    ) or public.is_admin()
  ) with check (
    exists (
      select 1 from public.option_groups g join public.menu_items i on i.id = g.item_id
      where g.id = group_id and public.owns_restaurant(i.restaurant_id)
    ) or public.is_admin()
  );

-- ---------- couriers ----------
create policy "couriers: read own" on public.couriers
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "couriers: update own" on public.couriers
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "couriers: admin manages" on public.couriers
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke update on public.couriers from authenticated, anon;
grant update (is_online, last_location, last_seen_at) on public.couriers to authenticated;

-- ---------- promos (validated server-side only) ----------
create policy "promo_codes: admin manages" on public.promo_codes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- orders (no direct writes: place_order / transition_order) ----------
create policy "orders: participants read" on public.orders
  for select to authenticated using (
    customer_id = auth.uid()
    or public.owns_restaurant(restaurant_id)
    or (courier_id is not null and courier_id = public.my_courier_id())
    or public.is_admin()
  );
revoke insert, update, delete on public.orders from authenticated, anon;

create policy "order_items: participants read" on public.order_items
  for select to authenticated using (public.can_see_order(order_id));
revoke insert, update, delete on public.order_items from authenticated, anon;

create policy "order_events: participants read" on public.order_events
  for select to authenticated using (public.can_see_order(order_id));
revoke insert, update, delete on public.order_events from authenticated, anon;

-- ---------- dispatch ----------
create policy "courier_offers: courier reads own" on public.courier_offers
  for select to authenticated using (courier_id = public.my_courier_id() or public.is_admin());
revoke insert, update, delete on public.courier_offers from authenticated, anon;

create policy "courier_locations: courier inserts own" on public.courier_locations
  for insert to authenticated with check (courier_id = public.my_courier_id());
create policy "courier_locations: courier and admin read" on public.courier_locations
  for select to authenticated using (courier_id = public.my_courier_id() or public.is_admin());

-- ---------- payments & ratings ----------
create policy "payments: participants read" on public.payments
  for select to authenticated using (public.can_see_order(order_id));
revoke insert, update, delete on public.payments from authenticated, anon;

create policy "ratings: participants read" on public.ratings
  for select to authenticated using (public.can_see_order(order_id));
create policy "ratings: customer rates delivered order" on public.ratings
  for insert to authenticated with check (
    exists (
      select 1 from public.orders o
      where o.id = order_id and o.customer_id = auth.uid() and o.status = 'delivered'
    )
  );
