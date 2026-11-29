do $$
declare
  has_quantity boolean;
  has_quantity_per_unit boolean;
begin
  if to_regclass('public.item_catalog') is null then
    raise exception 'Table public.item_catalog does not exist; apply 20261129_add_item_catalog.sql first';
  end if;

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'item_catalog'
      and column_name = 'quantity'
  ) into has_quantity;

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'item_catalog'
      and column_name = 'quantity_per_unit'
  ) into has_quantity_per_unit;

  if has_quantity then
    alter table public.item_catalog
      drop constraint if exists item_catalog_quantity_positive;
    if has_quantity_per_unit then
      alter table public.item_catalog
        drop constraint if exists item_catalog_quantity_per_unit_positive;
      update public.item_catalog
        set quantity_per_unit = quantity;
      alter table public.item_catalog
        drop column quantity;
    else
      alter table public.item_catalog
        rename column quantity to quantity_per_unit;
    end if;
  elsif not has_quantity_per_unit then
    alter table public.item_catalog
      add column quantity_per_unit numeric not null default 1;
  end if;
end
$$;

alter table public.item_catalog
  drop constraint if exists item_catalog_quantity_positive;
alter table public.item_catalog
  drop constraint if exists item_catalog_quantity_per_unit_positive;
alter table public.item_catalog
  add constraint item_catalog_quantity_per_unit_positive check (quantity_per_unit > 0);

notify pgrst, 'reload schema';
