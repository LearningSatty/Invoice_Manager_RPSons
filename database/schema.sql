-- Run this in your Supabase SQL Editor:
-- https://app.supabase.com/project/ijeafbhiqsnllouehvgh/sql

-- Drop all tables safely if they exist
drop table if exists invoice_items cascade;
drop table if exists item_catalog cascade;
drop table if exists invoices cascade;
drop table if exists buyers cascade;
drop table if exists sellers cascade;
drop table if exists buyer_addresses cascade;

-- Sellers / Firm table
create table if not exists sellers (
  id uuid default uuid_generate_v4() primary key,
  firm_name text not null,
  address text,
  city text,
  pincode text,
  phone text,
  gstin text,
  email text,
  state text,
  pan_number text,
  fssai_license_no text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Buyers table
create table if not exists buyers (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  gstin text,
  pan_no text,
  cin_no text,
  tin_no text,
  email text,
  phone text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Buyer addresses (billing & shipping)
create table if not exists buyer_addresses (
  id uuid default uuid_generate_v4() primary key,
  buyer_id uuid references buyers(id) on delete cascade,
  type text check (type in ('billing','shipping')) default 'billing',
  address_line text,
  phone text,
  city text,
  state text,
  pincode text,
  country text default 'India',
  is_default boolean default false,
  created_at timestamptz default now()
);

-- Invoices
create table if not exists invoices (
  id uuid default uuid_generate_v4() primary key,
  invoice_number text not null,
  date date,
  seller_id uuid references sellers(id),
  buyer_id uuid references buyers(id),
  billing_address_id uuid references buyer_addresses(id),
  shipping_address_id uuid references buyer_addresses(id),
  po_number text not null,
  place_of_supply text,
  state text,
  tax_percentage numeric default 0,
  subtotal numeric default 0,
  tax numeric default 0,
  total numeric default 0,
  total_in_words text,
  created_at timestamptz default now()
);

-- Invoice line items
create table if not exists invoice_items (
  id uuid default uuid_generate_v4() primary key,
  invoice_id uuid references invoices(id) on delete cascade,
  item_name text,
  item_code text,
  hsn_sac text,
  quantity numeric default 0,
  unit text,
  price_per_unit numeric default 0,
  amount numeric default 0
);

-- Reusable item catalog
create table if not exists item_catalog (
  id uuid default uuid_generate_v4() primary key,
  item_name text not null,
  item_code text not null,
  hsn_sac text not null,
  unit text not null,
  quantity_per_unit numeric not null default 1 check (quantity_per_unit > 0),
  item_price numeric not null check (item_price > 0),
  brand text not null default '',
  company text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists item_catalog_item_code_unique
  on item_catalog (lower(item_code));

-- Application users are managed through Supabase Auth; only role metadata is stored here.
create table if not exists app_users (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  role text not null check (role in ('super_admin', 'admin', 'supplier')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists app_users_username_lower_unique
  on app_users (lower(username));

create or replace function public.current_app_role()
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select role
  from public.app_users
  where id = auth.uid()
    and is_active = true
  limit 1
$$;

revoke all on function public.current_app_role() from public, anon;
grant execute on function public.current_app_role() to authenticated;

-- Row Level Security
alter table sellers enable row level security;
alter table buyers enable row level security;
alter table buyer_addresses enable row level security;
alter table invoices enable row level security;
alter table invoice_items enable row level security;
alter table item_catalog enable row level security;
alter table app_users enable row level security;

create policy "app_users_select_own" on app_users
  for select to authenticated using (id = auth.uid());

create policy "authenticated_read_sellers" on sellers
  for select to authenticated using (true);
create policy "admin_manage_sellers" on sellers for all to authenticated
  using (public.current_app_role() in ('super_admin', 'admin'))
  with check (public.current_app_role() in ('super_admin', 'admin'));

create policy "authenticated_read_buyers" on buyers
  for select to authenticated using (true);
create policy "admin_manage_buyers" on buyers for all to authenticated
  using (public.current_app_role() in ('super_admin', 'admin'))
  with check (public.current_app_role() in ('super_admin', 'admin'));

create policy "authenticated_read_buyer_addresses" on buyer_addresses
  for select to authenticated using (true);
create policy "admin_manage_buyer_addresses" on buyer_addresses for all to authenticated
  using (public.current_app_role() in ('super_admin', 'admin'))
  with check (public.current_app_role() in ('super_admin', 'admin'));

create policy "authenticated_manage_invoices" on invoices
  for all to authenticated using (true) with check (true);
create policy "authenticated_manage_invoice_items" on invoice_items
  for all to authenticated using (true) with check (true);

create policy "authenticated_read_item_catalog" on item_catalog
  for select to authenticated using (true);
create policy "admin_manage_item_catalog" on item_catalog for all to authenticated
  using (public.current_app_role() in ('super_admin', 'admin'))
  with check (public.current_app_role() in ('super_admin', 'admin'));

revoke all on all tables in schema public from anon;
revoke all on public.app_users from authenticated;
grant select on public.app_users to authenticated;
grant all on public.app_users to service_role;
grant select, insert, update, delete on public.sellers, public.buyers,
  public.buyer_addresses, public.invoices, public.invoice_items, public.item_catalog
  to authenticated;
grant all on public.sellers, public.buyers, public.buyer_addresses,
  public.invoices, public.invoice_items, public.item_catalog, public.app_users
  to service_role;
grant usage on schema public to authenticated;
grant usage on schema public to service_role;

notify pgrst, 'reload schema';
