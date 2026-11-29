create table if not exists public.item_catalog (
  id uuid primary key default uuid_generate_v4(),
  item_name text not null,
  item_code text not null,
  hsn_sac text not null,
  unit text not null,
  quantity_per_unit numeric not null default 1,
  brand text not null default '',
  company text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
declare
  has_quantity boolean;
  has_quantity_per_unit boolean;
begin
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

create unique index if not exists item_catalog_item_code_unique
  on public.item_catalog (lower(item_code));

alter table public.item_catalog enable row level security;

drop policy if exists "Allow all on item_catalog" on public.item_catalog;
create policy "Allow all on item_catalog"
  on public.item_catalog for all
  using (true)
  with check (true);

grant all on public.item_catalog to anon, authenticated;

notify pgrst, 'reload schema';
