-- Partner menu editor: photo storage and guards on menu writes.
-- Bucket `menu-images` is public to read (photos show on the restaurant page). Objects live at
-- `{restaurant_id}/{file}` and only that restaurant's owner (or an admin) can write them.
-- The browser shrinks photos to WebP before upload; the bucket caps size and type anyway.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menu-images', 'menu-images', true, 1048576, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- First path segment as a restaurant id; null (no access) when it isn't a uuid.
create or replace function private.menu_image_restaurant(p_name text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  return (storage.foldername(p_name))[1]::uuid;
exception when invalid_text_representation then
  return null;
end;
$$;

create policy "menu-images: owner uploads" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'menu-images'
    and (private.owns_restaurant(private.menu_image_restaurant(name)) or private.is_admin())
  );

create policy "menu-images: owner replaces" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'menu-images'
    and (private.owns_restaurant(private.menu_image_restaurant(name)) or private.is_admin())
  );

create policy "menu-images: owner deletes" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'menu-images'
    and (private.owns_restaurant(private.menu_image_restaurant(name)) or private.is_admin())
  );

-- ---------- menu editor guards ----------
-- RLS only checks that the owner owns menu_items.restaurant_id; this keeps an item inside a
-- category of that same restaurant, so nobody can slip an item into another restaurant's menu.
create or replace function private.menu_item_category_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.menu_categories c
    where c.id = new.category_id and c.restaurant_id = new.restaurant_id
  ) then
    raise exception 'the category belongs to another restaurant' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger menu_items_category_check
  before insert or update of category_id, restaurant_id on public.menu_items
  for each row execute function private.menu_item_category_check();

-- Photos are either bundled sample images or files in the menu-images bucket
-- (next/image only serves those hosts, so anything else would break the page).
alter table public.menu_items add constraint menu_items_image_path_check check (
  image_path is null
  or image_path ~ '^/sample/[a-z0-9/_-]+\.(webp|jpg|png)$'
  or image_path ~ '^https://[a-z0-9.-]+/storage/v1/object/public/menu-images/[0-9a-f-]{36}/[A-Za-z0-9._-]+$'
);
alter table public.restaurants add constraint restaurants_cover_path_check check (
  cover_path is null
  or cover_path ~ '^/sample/[a-z0-9/_-]+\.(webp|jpg|png)$'
  or cover_path ~ '^https://[a-z0-9.-]+/storage/v1/object/public/menu-images/[0-9a-f-]{36}/[A-Za-z0-9._-]+$'
);
