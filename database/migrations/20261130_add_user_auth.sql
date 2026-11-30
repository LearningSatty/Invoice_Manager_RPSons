create table if not exists public.app_users (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  role text not null check (role in ('admin', 'supplier')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists app_users_username_lower_unique
  on public.app_users (lower(username));

alter table public.app_users enable row level security;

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

drop policy if exists "app_users_select_own" on public.app_users;
create policy "app_users_select_own"
  on public.app_users for select to authenticated
  using (id = auth.uid());

revoke all on public.app_users from anon, authenticated;
grant select on public.app_users to authenticated;
grant all on public.app_users to service_role;

drop policy if exists "Allow all on sellers" on public.sellers;
drop policy if exists "Allow all on buyers" on public.buyers;
drop policy if exists "Allow all on buyer_addresses" on public.buyer_addresses;
drop policy if exists "Allow all on invoices" on public.invoices;
drop policy if exists "Allow all on invoice_items" on public.invoice_items;
drop policy if exists "Allow all on item_catalog" on public.item_catalog;

drop policy if exists "authenticated_read_sellers" on public.sellers;
drop policy if exists "admin_manage_sellers" on public.sellers;
create policy "authenticated_read_sellers"
  on public.sellers for select to authenticated using (true);
create policy "admin_manage_sellers"
  on public.sellers for all to authenticated
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

drop policy if exists "authenticated_read_buyers" on public.buyers;
drop policy if exists "admin_manage_buyers" on public.buyers;
create policy "authenticated_read_buyers"
  on public.buyers for select to authenticated using (true);
create policy "admin_manage_buyers"
  on public.buyers for all to authenticated
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

drop policy if exists "authenticated_read_buyer_addresses" on public.buyer_addresses;
drop policy if exists "admin_manage_buyer_addresses" on public.buyer_addresses;
create policy "authenticated_read_buyer_addresses"
  on public.buyer_addresses for select to authenticated using (true);
create policy "admin_manage_buyer_addresses"
  on public.buyer_addresses for all to authenticated
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

drop policy if exists "authenticated_manage_invoices" on public.invoices;
create policy "authenticated_manage_invoices"
  on public.invoices for all to authenticated using (true) with check (true);

drop policy if exists "authenticated_manage_invoice_items" on public.invoice_items;
create policy "authenticated_manage_invoice_items"
  on public.invoice_items for all to authenticated using (true) with check (true);

drop policy if exists "authenticated_read_item_catalog" on public.item_catalog;
drop policy if exists "admin_manage_item_catalog" on public.item_catalog;
create policy "authenticated_read_item_catalog"
  on public.item_catalog for select to authenticated using (true);
create policy "admin_manage_item_catalog"
  on public.item_catalog for all to authenticated
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

revoke all on public.sellers, public.buyers, public.buyer_addresses,
  public.invoices, public.invoice_items, public.item_catalog
  from anon;
grant select, insert, update, delete on public.sellers, public.buyers,
  public.buyer_addresses, public.invoices, public.invoice_items, public.item_catalog
  to authenticated;
grant all on public.sellers, public.buyers, public.buyer_addresses,
  public.invoices, public.invoice_items, public.item_catalog, public.app_users
  to service_role;
grant usage on schema public to authenticated;
grant usage on schema public to service_role;

notify pgrst, 'reload schema';
