-- Partner editing of option groups (sizes, extras). Owners already write these rows through the
-- "owner manages" RLS policies; these checks keep what they can save sane. place_order re-reads every
-- price, so nothing here is trusted from the browser.

alter table public.option_groups
  add constraint option_groups_names check (
    length(btrim(name_ar)) between 1 and 60 and length(btrim(name_en)) between 1 and 60
  ),
  add constraint option_groups_max_select_limit check (max_select <= 15);

alter table public.options
  add constraint options_names check (
    length(btrim(name_ar)) between 1 and 60 and length(btrim(name_en)) between 1 and 60
  ),
  -- piasters: up to 500 EGP on top of the item price
  add constraint options_price_delta_range check (price_delta between 0 and 50000);
