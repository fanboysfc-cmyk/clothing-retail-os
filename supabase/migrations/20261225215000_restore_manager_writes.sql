revoke all on public.memberships from authenticated;
grant select on public.memberships to authenticated;

grant select, insert, update, delete on public.products to authenticated;
grant select, insert, update, delete on public.product_variants to authenticated;
grant select, insert, update, delete on public.categories to authenticated;
grant select, insert, update, delete on public.suppliers to authenticated;
grant select, insert, update, delete on public.customers to authenticated;
grant select, insert, update, delete on public.branches to authenticated;
grant select, insert, update, delete on public.stock_locations to authenticated;
grant select, insert, update, delete on public.purchase_orders to authenticated;
grant select, insert, update, delete on public.purchase_order_items to authenticated;
grant select, insert, update, delete on public.expenses to authenticated;

