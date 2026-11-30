grant usage on schema public to service_role;

grant all on public.sellers, public.buyers, public.buyer_addresses,
  public.invoices, public.invoice_items, public.item_catalog, public.app_users
  to service_role;
