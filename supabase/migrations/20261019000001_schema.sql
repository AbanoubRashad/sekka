-- Sekka core schema
-- Money: integer piasters (1 EGP = 100). Locations: geography(Point, 4326).

create extension if not exists postgis with schema extensions;
create extension if not exists pg_cron;

-- ---------- enums ----------
create type public.user_role as enum ('customer', 'partner', 'courier', 'admin');
create type public.restaurant_status as enum ('pending', 'approved', 'suspended');
create type public.order_status as enum ('placed', 'accepted', 'preparing', 'ready', 'picked_up', 'delivered', 'cancelled');
create type public.payment_method as enum ('cash', 'card', 'wallet');
create type public.payment_status as enum ('pending', 'paid', 'failed', 'refunded');
create type public.offer_status as enum ('pending', 'accepted', 'declined', 'expired');
create type public.vehicle_type as enum ('motorbike', 'bicycle', 'car');
create type public.promo_kind as enum ('percent', 'fixed', 'free_delivery');

-- ---------- helpers ----------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------- profiles ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'customer',
  full_name text,
  phone text,
  locale text not null default 'ar' check (locale in ('ar', 'en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- every new auth user gets a customer profile; roles are only changed by admins / seed
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (new.id, new.raw_user_meta_data ->> 'full_name', new.phone);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false);
$$;

-- ---------- places ----------
create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  label text not null,
  location extensions.geography(Point, 4326) not null,
  building text,
  floor text,
  apartment text,
  landmark text,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.zones (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_ar text not null,
  name_en text not null,
  area extensions.geography(Polygon, 4326) not null,
  base_delivery_fee integer not null check (base_delivery_fee >= 0),
  per_km_fee integer not null check (per_km_fee >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- restaurants & menus ----------
create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id),
  slug text not null unique,
  name_ar text not null,
  name_en text not null,
  cuisine_tags text[] not null default '{}',
  logo_path text,
  cover_path text,
  location extensions.geography(Point, 4326) not null,
  zone_id uuid not null references public.zones (id),
  avg_prep_minutes integer not null default 15 check (avg_prep_minutes between 5 and 90),
  min_order integer not null default 0 check (min_order >= 0),
  is_open boolean not null default true,
  busy_until timestamptz,
  rating_avg numeric(2, 1) not null default 0,
  rating_count integer not null default 0,
  status public.restaurant_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.opening_hours (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  opens_at time not null,
  closes_at time not null, -- may be earlier than opens_at = closes after midnight
  unique (restaurant_id, weekday)
);

create table public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  name_ar text not null,
  name_en text not null,
  sort integer not null default 0
);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.menu_categories (id) on delete cascade,
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  name_ar text not null,
  name_en text not null,
  description_ar text,
  description_en text,
  price integer not null check (price >= 0),
  image_path text,
  is_available boolean not null default true,
  is_popular boolean not null default false,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.option_groups (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.menu_items (id) on delete cascade,
  name_ar text not null,
  name_en text not null,
  min_select integer not null default 0 check (min_select >= 0),
  max_select integer not null default 1 check (max_select >= 1),
  check (min_select <= max_select)
);

create table public.options (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.option_groups (id) on delete cascade,
  name_ar text not null,
  name_en text not null,
  price_delta integer not null default 0
);

-- ---------- couriers ----------
create table public.couriers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  vehicle public.vehicle_type not null default 'motorbike',
  plate text,
  is_online boolean not null default false,
  last_location extensions.geography(Point, 4326),
  last_seen_at timestamptz,
  active_order_id uuid,
  rating_avg numeric(2, 1) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- promos ----------
create table public.promo_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  kind public.promo_kind not null,
  value integer not null default 0 check (value >= 0),
  max_uses integer,
  per_user_limit integer not null default 1,
  min_subtotal integer not null default 0,
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- orders ----------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity (start with 1001) unique,
  customer_id uuid not null references public.profiles (id),
  restaurant_id uuid not null references public.restaurants (id),
  courier_id uuid references public.couriers (id),
  status public.order_status not null default 'placed',
  address_snapshot jsonb not null,
  dropoff extensions.geography(Point, 4326) not null,
  subtotal integer not null check (subtotal >= 0),
  delivery_fee integer not null check (delivery_fee >= 0),
  discount integer not null default 0 check (discount >= 0),
  total integer not null check (total >= 0),
  payment_method public.payment_method not null,
  payment_status public.payment_status not null default 'pending',
  promo_code_id uuid references public.promo_codes (id),
  delivery_code char(4) not null,
  prep_minutes integer,
  eta_at timestamptz,
  idempotency_key text unique,
  placed_at timestamptz not null default now(),
  accepted_at timestamptz,
  ready_at timestamptz,
  picked_up_at timestamptz,
  delivered_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.couriers
  add constraint couriers_active_order_fk foreign key (active_order_id) references public.orders (id) on delete set null;

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  menu_item_id uuid references public.menu_items (id) on delete set null,
  name_snapshot text not null,
  unit_price_snapshot integer not null,
  quantity integer not null check (quantity > 0),
  options_snapshot jsonb not null default '[]',
  line_total integer not null
);

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  from_status public.order_status,
  to_status public.order_status not null,
  actor_id uuid references public.profiles (id),
  actor_role public.user_role,
  meta jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table public.courier_offers (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  courier_id uuid not null references public.couriers (id) on delete cascade,
  status public.offer_status not null default 'pending',
  payout integer not null,
  distance_m integer not null,
  expires_at timestamptz not null,
  responded_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index courier_offers_one_pending_per_order
  on public.courier_offers (order_id) where status = 'pending';

create table public.courier_locations (
  id bigint generated always as identity primary key,
  courier_id uuid not null references public.couriers (id) on delete cascade,
  order_id uuid references public.orders (id) on delete set null,
  location extensions.geography(Point, 4326) not null,
  heading real,
  speed real,
  recorded_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  provider text not null default 'paymob',
  provider_ref text,
  amount integer not null,
  status public.payment_status not null default 'pending',
  raw jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders (id) on delete cascade,
  restaurant_stars smallint not null check (restaurant_stars between 1 and 5),
  courier_stars smallint check (courier_stars between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

-- ---------- indexes ----------
create index addresses_user_idx on public.addresses (user_id);
create index addresses_location_idx on public.addresses using gist (location);
create index zones_area_idx on public.zones using gist (area);
create index restaurants_location_idx on public.restaurants using gist (location);
create index restaurants_zone_idx on public.restaurants (zone_id);
create index restaurants_owner_idx on public.restaurants (owner_id);
create index menu_categories_restaurant_idx on public.menu_categories (restaurant_id);
create index menu_items_category_idx on public.menu_items (category_id);
create index menu_items_restaurant_idx on public.menu_items (restaurant_id);
create index option_groups_item_idx on public.option_groups (item_id);
create index options_group_idx on public.options (group_id);
create index couriers_online_idx on public.couriers (is_online);
create index couriers_location_idx on public.couriers using gist (last_location);
create index orders_status_idx on public.orders (status);
create index orders_restaurant_status_idx on public.orders (restaurant_id, status);
create index orders_customer_idx on public.orders (customer_id);
create index orders_courier_idx on public.orders (courier_id);
create index order_items_order_idx on public.order_items (order_id);
create index order_events_order_idx on public.order_events (order_id);
create index courier_offers_courier_idx on public.courier_offers (courier_id, status);
create index courier_locations_courier_time_idx on public.courier_locations (courier_id, recorded_at desc);
create index payments_order_idx on public.payments (order_id);

-- ---------- updated_at triggers ----------
do $$
declare
  t text;
begin
  foreach t in array array['profiles', 'addresses', 'zones', 'restaurants', 'menu_items', 'couriers', 'orders', 'payments']
  loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end;
$$;
