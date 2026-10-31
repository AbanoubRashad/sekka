-- Storage deletes need a SELECT policy too: without it `remove()` matches no rows and quietly
-- does nothing, so replaced photos stayed in the bucket. Owners (and admins) may read the rows of
-- their own restaurant's folder; visitors still get the photos through the public URL.

create policy "menu-images: owner reads" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'menu-images'
    and (private.owns_restaurant(private.menu_image_restaurant(name)) or private.is_admin())
  );
