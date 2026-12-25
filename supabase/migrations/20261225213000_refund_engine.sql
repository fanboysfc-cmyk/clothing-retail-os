create or replace function public.refund_sale(
  p_sale_id uuid,
  p_reason text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_business uuid;
  v_location uuid;
  v_item record;
begin
  if v_actor is null then
    raise exception 'authentication required';
  end if;

  select business_id, location_id
    into v_business, v_location
  from public.sales
  where id = p_sale_id;
  if v_business is null then
    raise exception 'sale not found';
  end if;

  if not exists (
    select 1 from public.memberships
    where user_id = v_actor
      and business_id = v_business
      and role in ('owner', 'manager')
      and is_active
  ) then
    raise exception 'manager or owner permission required';
  end if;

  if exists (
    select 1 from public.sales
    where id = p_sale_id and status = 'refunded'
  ) then
    raise exception 'sale has already been refunded';
  end if;

  if not exists (
    select 1 from public.sales
    where id = p_sale_id and status = 'completed'
  ) then
    raise exception 'only completed sales can be refunded';
  end if;

  for v_item in
    select si.variant_id, si.quantity
    from public.sale_items si
    where si.sale_id = p_sale_id
  loop
    insert into public.inventory_balances (business_id, variant_id, location_id, quantity)
    values (v_business, v_item.variant_id, v_location, 0)
    on conflict (variant_id, location_id) do nothing;

    update public.inventory_balances
    set quantity = quantity + v_item.quantity,
        version = version + 1,
        updated_at = now()
    where variant_id = v_item.variant_id and location_id = v_location;

    insert into public.inventory_movements (
      business_id, variant_id, location_id, quantity_delta,
      movement_type, reference_type, reference_id, reason, created_by
    ) values (
      v_business, v_item.variant_id, v_location, v_item.quantity,
      'refund', 'sale', p_sale_id, p_reason, v_actor
    );
  end loop;

  update public.sales
  set status = 'refunded'
  where id = p_sale_id;

  update public.payments
  set status = 'refunded'
  where sale_id = p_sale_id;

  insert into public.audit_logs (
    business_id, actor_id, action, entity_type, entity_id, metadata
  ) values (
    v_business, v_actor, 'sale.refunded', 'sale', p_sale_id,
    jsonb_build_object('reason', p_reason)
  );

  return jsonb_build_object('sale_id', p_sale_id, 'status', 'refunded');
end;
$$;

revoke all on function public.refund_sale(uuid, text) from public;
grant execute on function public.refund_sale(uuid, text) to authenticated;
