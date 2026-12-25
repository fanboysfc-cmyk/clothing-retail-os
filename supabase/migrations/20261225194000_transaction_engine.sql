revoke insert, update, delete on public.sales from authenticated;
revoke insert, update, delete on public.sale_items from authenticated;
revoke insert, update, delete on public.payments from authenticated;
revoke insert, update, delete on public.receipts from authenticated;
revoke insert, update, delete on public.inventory_balances from authenticated;
revoke insert, update, delete on public.inventory_movements from authenticated;
revoke insert, update, delete on public.product_variants from authenticated;
revoke insert, update, delete on public.purchase_orders from authenticated;
revoke insert, update, delete on public.purchase_order_items from authenticated;
revoke insert, update, delete on public.goods_receipts from authenticated;
revoke insert, update, delete on public.goods_receipt_items from authenticated;

create or replace function public.complete_sale(
  p_business_id uuid,
  p_branch_id uuid,
  p_location_id uuid,
  p_customer_id uuid,
  p_receipt_number text,
  p_idempotency_key text,
  p_discount numeric,
  p_items jsonb,
  p_payments jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_sale_id uuid;
  v_item jsonb;
  v_payment jsonb;
  v_variant_id uuid;
  v_quantity integer;
  v_price numeric(12,2);
  v_subtotal numeric(12,2) := 0;
  v_discount numeric(12,2) := greatest(coalesce(p_discount, 0), 0);
  v_total numeric(12,2);
  v_paid numeric(12,2) := 0;
  v_location_business uuid;
  v_location_branch uuid;
begin
  if v_actor is null then
    raise exception 'authentication required';
  end if;

  if p_idempotency_key is null or length(p_idempotency_key) < 8 or length(p_idempotency_key) > 128 then
    raise exception 'invalid idempotency key';
  end if;

  if not exists (
    select 1 from public.memberships
    where user_id = v_actor
      and business_id = p_business_id
      and (branch_id is null or branch_id = p_branch_id)
      and role in ('owner', 'manager', 'cashier')
      and is_active
  ) then
    raise exception 'not authorised for this sale';
  end if;

  select l.business_id, l.branch_id
    into v_location_business, v_location_branch
  from public.stock_locations l
  where l.id = p_location_id;

  if v_location_business is distinct from p_business_id or v_location_branch is distinct from p_branch_id then
    raise exception 'invalid stock location';
  end if;

  select id into v_sale_id
  from public.sales
  where business_id = p_business_id and idempotency_key = p_idempotency_key;
  if v_sale_id is not null then
    return jsonb_build_object('sale_id', v_sale_id, 'idempotent_replay', true);
  end if;

  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'sale must contain at least one item';
  end if;

  insert into public.sales (
    business_id, branch_id, customer_id, location_id, receipt_number,
    status, subtotal, discount, tax, total, idempotency_key, created_by
  ) values (
    p_business_id, p_branch_id, p_customer_id, p_location_id, p_receipt_number,
    'pending', 0, v_discount, 0, 0, p_idempotency_key, v_actor
  ) returning id into v_sale_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_variant_id := (v_item->>'variant_id')::uuid;
    v_quantity := (v_item->>'quantity')::integer;
    if v_quantity is null or v_quantity <= 0 then
      raise exception 'invalid sale quantity';
    end if;

    select pv.retail_price into v_price
    from public.product_variants pv
    where pv.id = v_variant_id
      and pv.business_id = p_business_id
      and pv.is_active;
    if v_price is null then
      raise exception 'invalid product variant';
    end if;

    insert into public.inventory_balances (business_id, variant_id, location_id, quantity, version)
    values (p_business_id, v_variant_id, p_location_id, 0, 0)
    on conflict (variant_id, location_id) do nothing;

    if (select quantity
        from public.inventory_balances
        where variant_id = v_variant_id and location_id = p_location_id
        for update) < v_quantity then
      raise exception 'insufficient stock';
    end if;

    update public.inventory_balances
    set quantity = quantity - v_quantity,
        version = version + 1,
        updated_at = now()
    where variant_id = v_variant_id and location_id = p_location_id;

    insert into public.inventory_movements (
      business_id, variant_id, location_id, quantity_delta,
      movement_type, reference_type, reference_id, created_by
    ) values (
      p_business_id, v_variant_id, p_location_id, -v_quantity,
      'sale', 'sale', v_sale_id, v_actor
    );

    insert into public.sale_items (sale_id, variant_id, quantity, unit_price, discount, line_total)
    values (v_sale_id, v_variant_id, v_quantity, v_price, 0, v_price * v_quantity);

    v_subtotal := v_subtotal + (v_price * v_quantity);
  end loop;

  v_total := greatest(v_subtotal - v_discount, 0);
  if p_payments is null or jsonb_array_length(p_payments) = 0 then
    raise exception 'sale must contain at least one payment';
  end if;

  for v_payment in select * from jsonb_array_elements(p_payments)
  loop
    v_paid := v_paid + greatest((v_payment->>'amount')::numeric, 0);
    insert into public.payments (
      business_id, sale_id, method, amount, status, external_reference
    ) values (
      p_business_id, v_sale_id,
      v_payment->>'method',
      greatest((v_payment->>'amount')::numeric, 0),
      'confirmed',
      v_payment->>'external_reference'
    );
  end loop;

  if v_paid <> v_total then
    raise exception 'payment total does not match sale total';
  end if;

  update public.sales
  set status = 'completed',
      subtotal = v_subtotal,
      discount = v_discount,
      tax = 0,
      total = v_total,
      completed_at = now()
  where id = v_sale_id;

  insert into public.receipts (business_id, sale_id, receipt_number)
  values (p_business_id, v_sale_id, p_receipt_number);

  insert into public.audit_logs (
    business_id, actor_id, action, entity_type, entity_id, metadata
  ) values (
    p_business_id, v_actor, 'sale.completed', 'sale', v_sale_id,
    jsonb_build_object('idempotency_key', p_idempotency_key, 'total', v_total)
  );

  return jsonb_build_object(
    'sale_id', v_sale_id,
    'receipt_number', p_receipt_number,
    'subtotal', v_subtotal,
    'discount', v_discount,
    'total', v_total,
    'idempotent_replay', false
  );
end;
$$;

revoke all on function public.complete_sale(uuid, uuid, uuid, uuid, text, text, numeric, jsonb, jsonb) from public;
grant execute on function public.complete_sale(uuid, uuid, uuid, uuid, text, text, numeric, jsonb, jsonb) to authenticated;

