alter table public.app_users
  drop constraint if exists app_users_role_check;

alter table public.app_users
  add constraint app_users_role_check
  check (role in ('super_admin', 'admin', 'supplier'));

update public.app_users
set role = 'super_admin'
where id = (
  select id
  from public.app_users
  where role = 'admin'
    and not exists (
      select 1
      from public.app_users
      where role = 'super_admin'
    )
  order by created_at asc
  limit 1
);

drop policy if exists "admin_manage_sellers" on public.sellers;
create policy "admin_manage_sellers"
  on public.sellers for all to authenticated
  using (public.current_app_role() in ('super_admin', 'admin'))
  with check (public.current_app_role() in ('super_admin', 'admin'));

drop policy if exists "admin_manage_buyers" on public.buyers;
create policy "admin_manage_buyers"
  on public.buyers for all to authenticated
  using (public.current_app_role() in ('super_admin', 'admin'))
  with check (public.current_app_role() in ('super_admin', 'admin'));

drop policy if exists "admin_manage_buyer_addresses" on public.buyer_addresses;
create policy "admin_manage_buyer_addresses"
  on public.buyer_addresses for all to authenticated
  using (public.current_app_role() in ('super_admin', 'admin'))
  with check (public.current_app_role() in ('super_admin', 'admin'));

drop policy if exists "admin_manage_item_catalog" on public.item_catalog;
create policy "admin_manage_item_catalog"
  on public.item_catalog for all to authenticated
  using (public.current_app_role() in ('super_admin', 'admin'))
  with check (public.current_app_role() in ('super_admin', 'admin'));

notify pgrst, 'reload schema';
