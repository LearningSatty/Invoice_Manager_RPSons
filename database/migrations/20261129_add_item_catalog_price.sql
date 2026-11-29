alter table public.item_catalog
  add column if not exists item_price numeric;

alter table public.item_catalog
  drop constraint if exists item_catalog_item_price_positive;
alter table public.item_catalog
  add constraint item_catalog_item_price_positive
  check (item_price is null or item_price > 0);

notify pgrst, 'reload schema';
