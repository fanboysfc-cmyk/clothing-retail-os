create or replace function public.is_manager_for(p_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.memberships
    where user_id = auth.uid()
      and business_id = p_business_id
      and role in ('owner', 'manager')
      and is_active
  )
$$;

create or replace function public.is_owner_for(p_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.memberships
    where user_id = auth.uid()
      and business_id = p_business_id
      and role = 'owner'
      and is_active
  )
$$;

revoke all on function public.is_manager_for(uuid) from public;
grant execute on function public.is_manager_for(uuid) to authenticated;
revoke all on function public.is_owner_for(uuid) from public;
grant execute on function public.is_owner_for(uuid) to authenticated;

drop policy if exists "branch scope" on public.branches;
drop policy if exists "category scope" on public.categories;
drop policy if exists "product scope" on public.products;
drop policy if exists "variant scope" on public.product_variants;
drop policy if exists "supplier scope" on public.suppliers;
drop policy if exists "customer scope" on public.customers;
drop policy if exists "stock location scope" on public.stock_locations;
drop policy if exists "inventory balance scope" on public.inventory_balances;
drop policy if exists "movement scope" on public.inventory_movements;
drop policy if exists "purchase scope" on public.purchase_orders;
drop policy if exists "purchase item scope" on public.purchase_order_items;
drop policy if exists "goods receipt scope" on public.goods_receipts;
drop policy if exists "goods receipt item scope" on public.goods_receipt_items;
drop policy if exists "sale scope" on public.sales;
drop policy if exists "sale item scope" on public.sale_items;
drop policy if exists "payment scope" on public.payments;
drop policy if exists "receipt scope" on public.receipts;
drop policy if exists "expense scope" on public.expenses;
drop policy if exists "audit scope" on public.audit_logs;
drop policy if exists "idempotency scope" on public.transaction_idempotency;
drop policy if exists "memberships read own" on public.memberships;

create policy "membership own read"
on public.memberships for select to authenticated
using (user_id = auth.uid());

create policy "membership owner read"
on public.memberships for select to authenticated
using (public.is_owner_for(business_id));

create policy "membership owner insert"
on public.memberships for insert to authenticated
with check (public.is_owner_for(business_id) or (user_id = auth.uid() and role = 'owner'));

create policy "membership owner update"
on public.memberships for update to authenticated
using (public.is_owner_for(business_id))
with check (public.is_owner_for(business_id));

create policy "branch read"
on public.branches for select to authenticated
using (business_id in (select public.user_business_ids()));

create policy "branch owner manage"
on public.branches for all to authenticated
using (public.is_owner_for(business_id))
with check (public.is_owner_for(business_id));

create policy "category read"
on public.categories for select to authenticated
using (business_id in (select public.user_business_ids()));

create policy "category manager manage"
on public.categories for all to authenticated
using (public.is_manager_for(business_id))
with check (public.is_manager_for(business_id));

create policy "product read"
on public.products for select to authenticated
using (business_id in (select public.user_business_ids()));

create policy "product manager manage"
on public.products for all to authenticated
using (public.is_manager_for(business_id))
with check (public.is_manager_for(business_id));

create policy "variant read"
on public.product_variants for select to authenticated
using (business_id in (select public.user_business_ids()));

create policy "variant manager manage"
on public.product_variants for all to authenticated
using (public.is_manager_for(business_id))
with check (public.is_manager_for(business_id));

create policy "supplier read"
on public.suppliers for select to authenticated
using (business_id in (select public.user_business_ids()));

create policy "supplier manager manage"
on public.suppliers for all to authenticated
using (public.is_manager_for(business_id))
with check (public.is_manager_for(business_id));

create policy "customer read"
on public.customers for select to authenticated
using (business_id in (select public.user_business_ids()));

create policy "customer manager manage"
on public.customers for all to authenticated
using (public.is_manager_for(business_id))
with check (public.is_manager_for(business_id));

create policy "stock location read"
on public.stock_locations for select to authenticated
using (business_id in (select public.user_business_ids()));

create policy "stock location manager manage"
on public.stock_locations for all to authenticated
using (public.is_manager_for(business_id))
with check (public.is_manager_for(business_id));

create policy "inventory read"
on public.inventory_balances for select to authenticated
using (business_id in (select public.user_business_ids()));

create policy "movement read"
on public.inventory_movements for select to authenticated
using (business_id in (select public.user_business_ids()));

create policy "purchase read"
on public.purchase_orders for select to authenticated
using (business_id in (select public.user_business_ids()));

create policy "purchase manager manage"
on public.purchase_orders for all to authenticated
using (public.is_manager_for(business_id))
with check (public.is_manager_for(business_id));

create policy "purchase item read"
on public.purchase_order_items for select to authenticated
using (
  exists (
    select 1 from public.purchase_orders p
    where p.id = purchase_order_id
      and p.business_id in (select public.user_business_ids())
  )
);

create policy "purchase item manager manage"
on public.purchase_order_items for all to authenticated
using (
  exists (
    select 1 from public.purchase_orders p
    where p.id = purchase_order_id
      and public.is_manager_for(p.business_id)
  )
)
with check (
  exists (
    select 1 from public.purchase_orders p
    where p.id = purchase_order_id
      and public.is_manager_for(p.business_id)
  )
);

create policy "goods receipt read"
on public.goods_receipts for select to authenticated
using (business_id in (select public.user_business_ids()));

create policy "goods receipt manager manage"
on public.goods_receipts for all to authenticated
using (public.is_manager_for(business_id))
with check (public.is_manager_for(business_id));

create policy "goods receipt item read"
on public.goods_receipt_items for select to authenticated
using (
  exists (
    select 1 from public.goods_receipts r
    where r.id = goods_receipt_id
      and r.business_id in (select public.user_business_ids())
  )
);

create policy "sale read"
on public.sales for select to authenticated
using (business_id in (select public.user_business_ids()));

create policy "sale item read"
on public.sale_items for select to authenticated
using (
  exists (
    select 1 from public.sales s
    where s.id = sale_id
      and s.business_id in (select public.user_business_ids())
  )
);

create policy "payment read"
on public.payments for select to authenticated
using (business_id in (select public.user_business_ids()));

create policy "receipt read"
on public.receipts for select to authenticated
using (business_id in (select public.user_business_ids()));

create policy "expense read"
on public.expenses for select to authenticated
using (business_id in (select public.user_business_ids()));

create policy "expense manager manage"
on public.expenses for all to authenticated
using (public.is_manager_for(business_id))
with check (public.is_manager_for(business_id));

create policy "audit manager read"
on public.audit_logs for select to authenticated
using (public.is_manager_for(business_id));

revoke all on public.inventory_balances from authenticated;
revoke all on public.inventory_movements from authenticated;
revoke all on public.sales from authenticated;
revoke all on public.sale_items from authenticated;
revoke all on public.payments from authenticated;
revoke all on public.receipts from authenticated;
revoke all on public.audit_logs from authenticated;
revoke all on public.transaction_idempotency from authenticated;

grant select on public.inventory_balances to authenticated;
grant select on public.inventory_movements to authenticated;
grant select on public.sales to authenticated;
grant select on public.sale_items to authenticated;
grant select on public.payments to authenticated;
grant select on public.receipts to authenticated;

alter table public.inventory_movements add constraint inventory_movements_delta_required
  check (quantity_delta <> 0);

alter table public.audit_logs add constraint audit_action_not_empty
  check (length(btrim(action)) > 0);

create or replace function public.bootstrap_business(
  p_business_name text,
  p_branch_name text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_business uuid;
  v_branch uuid;
  v_location uuid;
begin
  if v_user is null then
    raise exception 'authentication required';
  end if;
  if exists (select 1 from public.memberships where user_id = v_user) then
    raise exception 'account already belongs to a business';
  end if;
  if p_business_name is null or length(btrim(p_business_name)) < 2 then
    raise exception 'business name is required';
  end if;
  if p_branch_name is null or length(btrim(p_branch_name)) < 2 then
    raise exception 'branch name is required';
  end if;
  insert into public.businesses (name) values (btrim(p_business_name)) returning id into v_business;
  insert into public.branches (business_id, name) values (v_business, btrim(p_branch_name)) returning id into v_branch;
  insert into public.memberships (business_id, branch_id, user_id, role)
  values (v_business, v_branch, v_user, 'owner');
  insert into public.stock_locations (business_id, branch_id, name)
  values (v_business, v_branch, 'Main stock') returning id into v_location;
  insert into public.categories (business_id, name)
  values
    (v_business, 'Men''s Clothing'),
    (v_business, 'Women''s Clothing'),
    (v_business, 'Unisex'),
    (v_business, 'Accessories');
  return jsonb_build_object(
    'business_id', v_business,
    'branch_id', v_branch,
    'location_id', v_location
  );
end;
$$;

revoke all on function public.bootstrap_business(text, text) from public;
grant execute on function public.bootstrap_business(text, text) to authenticated;
