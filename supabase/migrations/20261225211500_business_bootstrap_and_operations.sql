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
  if exists (
    select 1 from public.memberships where user_id = v_user
  ) then
    raise exception 'account already belongs to a business';
  end if;
  if p_business_name is null or length(btrim(p_business_name)) < 2 then
    raise exception 'business name is required';
  end if;
  if p_branch_name is null or length(btrim(p_branch_name)) < 2 then
    raise exception 'branch name is required';
  end if;

  insert into public.businesses (name)
  values (btrim(p_business_name))
  returning id into v_business;

  insert into public.branches (business_id, name)
  values (v_business, btrim(p_branch_name))
  returning id into v_branch;

  insert into public.memberships (business_id, branch_id, user_id, role)
  values (v_business, v_branch, v_user, 'owner');

  insert into public.stock_locations (business_id, branch_id, name)
  values (v_business, v_branch, 'Main stock')
  returning id into v_location;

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

create or replace function public.adjust_inventory(
  p_business_id uuid,
  p_location_id uuid,
  p_variant_id uuid,
  p_quantity_delta integer,
  p_reason text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_location_business uuid;
  v_new_quantity integer;
begin
  if v_actor is null then
    raise exception 'authentication required';
  end if;
  if p_quantity_delta = 0 then
    raise exception 'quantity change must not be zero';
  end if;
  if not exists (
    select 1 from public.memberships
    where user_id = v_actor and business_id = p_business_id
      and role in ('owner', 'manager') and is_active
  ) then
    raise exception 'manager or owner permission required';
  end if;
  select business_id into v_location_business
  from public.stock_locations where id = p_location_id;
  if v_location_business is distinct from p_business_id then
    raise exception 'invalid stock location';
  end if;

  insert into public.inventory_balances (business_id, variant_id, location_id, quantity)
  values (p_business_id, p_variant_id, p_location_id, 0)
  on conflict (variant_id, location_id) do nothing;

  update public.inventory_balances
  set quantity = quantity + p_quantity_delta,
      version = version + 1,
      updated_at = now()
  where variant_id = p_variant_id
    and location_id = p_location_id
    and quantity + p_quantity_delta >= 0
  returning quantity into v_new_quantity;

  if v_new_quantity is null then
    raise exception 'inventory adjustment would make stock negative';
  end if;

  insert into public.inventory_movements (
    business_id, variant_id, location_id, quantity_delta,
    movement_type, reason, created_by
  ) values (
    p_business_id, p_variant_id, p_location_id, p_quantity_delta,
    'adjustment', p_reason, v_actor
  );

  insert into public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
  values (
    p_business_id, v_actor, 'inventory.adjusted', 'product_variant', p_variant_id,
    jsonb_build_object('location_id', p_location_id, 'quantity_delta', p_quantity_delta, 'reason', p_reason)
  );

  return jsonb_build_object('quantity', v_new_quantity);
end;
$$;

revoke all on function public.adjust_inventory(uuid, uuid, uuid, integer, text) from public;
grant execute on function public.adjust_inventory(uuid, uuid, uuid, integer, text) to authenticated;

create or replace function public.receive_purchase(
  p_business_id uuid,
  p_purchase_order_id uuid,
  p_location_id uuid,
  p_receipt_reference text,
  p_items jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_receipt_id uuid;
  v_item jsonb;
  v_variant_id uuid;
  v_quantity integer;
  v_order_branch uuid;
  v_location_business uuid;
begin
  if v_actor is null then
    raise exception 'authentication required';
  end if;
  if not exists (
    select 1 from public.memberships
    where user_id = v_actor and business_id = p_business_id
      and role in ('owner', 'manager') and is_active
  ) then
    raise exception 'manager or owner permission required';
  end if;
  select branch_id into v_order_branch
  from public.purchase_orders
  where id = p_purchase_order_id and business_id = p_business_id;
  if v_order_branch is null then
    raise exception 'invalid purchase order';
  end if;
  select business_id into v_location_business
  from public.stock_locations where id = p_location_id;
  if v_location_business is distinct from p_business_id then
    raise exception 'invalid stock location';
  end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'receipt must contain at least one item';
  end if;

  insert into public.goods_receipts (
    business_id, purchase_order_id, location_id, reference, received_by
  ) values (
    p_business_id, p_purchase_order_id, p_location_id, p_receipt_reference, v_actor
  ) returning id into v_receipt_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_variant_id := (v_item->>'variant_id')::uuid;
    v_quantity := (v_item->>'quantity')::integer;
    if v_quantity is null or v_quantity <= 0 then
      raise exception 'invalid received quantity';
    end if;

    if not exists (
      select 1 from public.purchase_order_items poi
      join public.product_variants pv on pv.id = poi.variant_id
      where poi.purchase_order_id = p_purchase_order_id
        and poi.variant_id = v_variant_id
        and pv.business_id = p_business_id
    ) then
      raise exception 'variant is not in purchase order';
    end if;

    update public.purchase_order_items
    set received_quantity = received_quantity + v_quantity
    where purchase_order_id = p_purchase_order_id
      and variant_id = v_variant_id
      and received_quantity + v_quantity <= ordered_quantity;
    if not found then
      raise exception 'received quantity exceeds ordered quantity';
    end if;

    insert into public.goods_receipt_items (goods_receipt_id, variant_id, quantity)
    values (v_receipt_id, v_variant_id, v_quantity);

    insert into public.inventory_balances (business_id, variant_id, location_id, quantity)
    values (p_business_id, v_variant_id, p_location_id, 0)
    on conflict (variant_id, location_id) do nothing;

    update public.inventory_balances
    set quantity = quantity + v_quantity,
        version = version + 1,
        updated_at = now()
    where variant_id = v_variant_id and location_id = p_location_id;

    insert into public.inventory_movements (
      business_id, variant_id, location_id, quantity_delta,
      movement_type, reference_type, reference_id, created_by
    ) values (
      p_business_id, v_variant_id, p_location_id, v_quantity,
      'goods_receipt', 'goods_receipt', v_receipt_id, v_actor
    );
  end loop;

  update public.purchase_orders
  set status = case
    when not exists (
      select 1 from public.purchase_order_items
      where purchase_order_id = p_purchase_order_id
        and received_quantity < ordered_quantity
    ) then 'received'
    else 'part_received'
  end
  where id = p_purchase_order_id;

  insert into public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
  values (
    p_business_id, v_actor, 'goods_receipt.completed', 'goods_receipt', v_receipt_id,
    jsonb_build_object('purchase_order_id', p_purchase_order_id)
  );

  return jsonb_build_object('goods_receipt_id', v_receipt_id);
end;
$$;

revoke all on function public.receive_purchase(uuid, uuid, uuid, text, jsonb) from public;
grant execute on function public.receive_purchase(uuid, uuid, uuid, text, jsonb) to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'product images own business'
  ) then
    create policy "product images own business"
    on storage.objects for all
    to authenticated
    using (
      bucket_id = 'product-images'
      and (storage.foldername(name))[1] in (
        select id::text from public.businesses
        where id in (select public.user_business_ids())
      )
    )
    with check (
      bucket_id = 'product-images'
      and (storage.foldername(name))[1] in (
        select id::text from public.businesses
        where id in (select public.user_business_ids())
      )
    );
  end if;
end;
$$;
