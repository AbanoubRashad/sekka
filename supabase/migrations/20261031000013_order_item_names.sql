-- Order lines keep the item name in both languages, like their options already do, so a receipt
-- reads in the viewer's language instead of the one the order was placed in.
-- name_snapshot stays as the name the customer saw when ordering.

alter table public.order_items add column if not exists names_snapshot jsonb;
alter table public.order_items add constraint order_items_names_snapshot_shape check (
  names_snapshot is null
  or (jsonb_typeof(names_snapshot -> 'ar') = 'string' and jsonb_typeof(names_snapshot -> 'en') = 'string')
);

-- Past orders: take today's menu names (the item may have been renamed since; good enough for history).
update public.order_items oi
set names_snapshot = jsonb_build_object('ar', mi.name_ar, 'en', mi.name_en)
from public.menu_items mi
where mi.id = oi.menu_item_id and oi.names_snapshot is null;

-- place_order: patched like 000009/000010 so the rest of the body stays as it is.
do $$
declare
  v_def text := pg_get_functiondef('public.place_order(jsonb)'::regprocedure);
  v_name text := E'      ''name'', case when v_locale = ''en'' then v_item.name_en else v_item.name_ar end,\n';
  v_cols text := 'options_snapshot, line_total, notes)';
  v_vals text := E'(l ->> ''unit'')::integer * (l ->> ''qty'')::integer, l ->> ''notes''\n';
begin
  if position(v_name in v_def) = 0 or position(v_cols in v_def) = 0 or position(v_vals in v_def) = 0 then
    raise exception 'place_order body changed; update this migration';
  end if;
  v_def := replace(v_def, v_name,
    v_name || E'      ''names'', jsonb_build_object(''ar'', v_item.name_ar, ''en'', v_item.name_en),\n');
  v_def := replace(v_def, v_cols, 'options_snapshot, line_total, notes, names_snapshot)');
  v_def := replace(v_def, v_vals,
    E'(l ->> ''unit'')::integer * (l ->> ''qty'')::integer, l ->> ''notes'', l -> ''names''\n');
  execute v_def;
end $$;
