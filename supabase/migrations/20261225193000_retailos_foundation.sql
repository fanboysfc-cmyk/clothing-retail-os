create extension if not exists pgcrypto;

create type public.membership_role as enum ('owner', 'manager', 'cashier');
create type public.sale_status as enum ('pending', 'completed', 'refunded', 'cancelled');
create type public.payment_status as enum ('pending', 'confirmed', 'failed', 'refunded');
create type public.purchase_status as enum ('draft', 'ordered', 'part_received', 'received', 'cancelled');

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  legal_name text,
  tax_identifier text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  name text not null,
  address text,
  timezone text not null default 'Africa/Accra',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  branch_id uuid references public.branches(id) on delete restrict,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.membership_role not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (business_id, branch_id, user_id)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  name text not null,
  parent_id uuid references public.categories(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (business_id, name)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  category_id uuid references public.categories(id) on delete restrict,
  name text not null,
  base_sku text not null,
  description text,
  image_path text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, base_sku)
);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete restrict,
  business_id uuid not null references public.businesses(id) on delete restrict,
  sku text not null,
  barcode text,
  size text,
  colour text,
  retail_price numeric(12,2) not null check (retail_price >= 0),
  cost_price numeric(12,2) check (cost_price >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, sku),
  unique (business_id, barcode)
);

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  name text not null,
  contact_name text,
  email text,
  phone text,
  address text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  name text not null,
  email text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.stock_locations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  branch_id uuid not null references public.branches(id) on delete restrict,
  name text not null,
  created_at timestamptz not null default now(),
  unique (branch_id, name)
);

create table public.inventory_balances (
  business_id uuid not null references public.businesses(id) on delete restrict,
  variant_id uuid not null references public.product_variants(id) on delete restrict,
  location_id uuid not null references public.stock_locations(id) on delete restrict,
  quantity integer not null default 0 check (quantity >= 0),
  version integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (variant_id, location_id)
);

create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  variant_id uuid not null references public.product_variants(id) on delete restrict,
  location_id uuid not null references public.stock_locations(id) on delete restrict,
  quantity_delta integer not null,
  movement_type text not null,
  reference_type text,
  reference_id uuid,
  reason text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  branch_id uuid not null references public.branches(id) on delete restrict,
  supplier_id uuid not null references public.suppliers(id) on delete restrict,
  reference text not null,
  status public.purchase_status not null default 'draft',
  total_amount numeric(12,2) not null default 0 check (total_amount >= 0),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (business_id, reference)
);

create table public.purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references public.purchase_orders(id) on delete restrict,
  variant_id uuid not null references public.product_variants(id) on delete restrict,
  ordered_quantity integer not null check (ordered_quantity > 0),
  received_quantity integer not null default 0 check (received_quantity >= 0),
  unit_cost numeric(12,2) not null check (unit_cost >= 0)
);

create table public.goods_receipts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  purchase_order_id uuid not null references public.purchase_orders(id) on delete restrict,
  location_id uuid not null references public.stock_locations(id) on delete restrict,
  reference text not null,
  received_at timestamptz not null default now(),
  received_by uuid references public.profiles(id),
  unique (business_id, reference)
);

create table public.goods_receipt_items (
  id uuid primary key default gen_random_uuid(),
  goods_receipt_id uuid not null references public.goods_receipts(id) on delete restrict,
  variant_id uuid not null references public.product_variants(id) on delete restrict,
  quantity integer not null check (quantity > 0)
);

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  branch_id uuid not null references public.branches(id) on delete restrict,
  customer_id uuid references public.customers(id) on delete restrict,
  location_id uuid not null references public.stock_locations(id) on delete restrict,
  receipt_number text not null,
  status public.sale_status not null default 'pending',
  subtotal numeric(12,2) not null default 0 check (subtotal >= 0),
  discount numeric(12,2) not null default 0 check (discount >= 0),
  tax numeric(12,2) not null default 0 check (tax >= 0),
  total numeric(12,2) not null default 0 check (total >= 0),
  idempotency_key text not null,
  created_by uuid references public.profiles(id),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (business_id, receipt_number),
  unique (business_id, idempotency_key)
);

create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete restrict,
  variant_id uuid not null references public.product_variants(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  discount numeric(12,2) not null default 0 check (discount >= 0),
  line_total numeric(12,2) not null check (line_total >= 0)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  sale_id uuid not null references public.sales(id) on delete restrict,
  method text not null,
  amount numeric(12,2) not null check (amount >= 0),
  status public.payment_status not null default 'pending',
  external_reference text,
  created_at timestamptz not null default now()
);

create table public.receipts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  sale_id uuid not null references public.sales(id) on delete restrict,
  receipt_number text not null,
  issued_at timestamptz not null default now(),
  unique (business_id, receipt_number),
  unique (sale_id)
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  branch_id uuid references public.branches(id) on delete restrict,
  category text not null,
  description text,
  amount numeric(12,2) not null check (amount >= 0),
  incurred_at timestamptz not null default now(),
  created_by uuid references public.profiles(id)
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  actor_id uuid references public.profiles(id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.transaction_idempotency (
  business_id uuid not null references public.businesses(id) on delete restrict,
  key text not null,
  operation text not null,
  response jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  primary key (business_id, key)
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', new.email))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.user_business_ids()
returns setof uuid language sql stable security definer set search_path = public
as $$ select business_id from public.memberships where user_id = auth.uid() and is_active = true $$;

create or replace function public.has_role(required_role text)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.memberships
    where user_id = auth.uid() and is_active = true
      and case required_role
        when 'owner' then role = 'owner'
        when 'manager' then role in ('owner', 'manager')
        when 'cashier' then role in ('owner', 'manager', 'cashier')
        else false
      end
  )
$$;

alter table public.businesses enable row level security;
alter table public.branches enable row level security;
alter table public.profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.suppliers enable row level security;
alter table public.customers enable row level security;
alter table public.stock_locations enable row level security;
alter table public.inventory_balances enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.purchase_order_items enable row level security;
alter table public.goods_receipts enable row level security;
alter table public.goods_receipt_items enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.payments enable row level security;
alter table public.receipts enable row level security;
alter table public.expenses enable row level security;
alter table public.audit_logs enable row level security;
alter table public.transaction_idempotency enable row level security;

create policy "profiles read own" on public.profiles for select to authenticated using (id = auth.uid());
create policy "profiles update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "memberships read own" on public.memberships for select to authenticated using (user_id = auth.uid());

create policy "business scope" on public.businesses for select to authenticated using (id in (select public.user_business_ids()));
create policy "branch scope" on public.branches for all to authenticated using (business_id in (select public.user_business_ids())) with check (business_id in (select public.user_business_ids()));
create policy "category scope" on public.categories for all to authenticated using (business_id in (select public.user_business_ids())) with check (business_id in (select public.user_business_ids()));
create policy "product scope" on public.products for all to authenticated using (business_id in (select public.user_business_ids())) with check (business_id in (select public.user_business_ids()));
create policy "variant scope" on public.product_variants for all to authenticated using (business_id in (select public.user_business_ids())) with check (business_id in (select public.user_business_ids()));
create policy "supplier scope" on public.suppliers for all to authenticated using (business_id in (select public.user_business_ids())) with check (business_id in (select public.user_business_ids()));
create policy "customer scope" on public.customers for all to authenticated using (business_id in (select public.user_business_ids())) with check (business_id in (select public.user_business_ids()));
create policy "stock location scope" on public.stock_locations for all to authenticated using (business_id in (select public.user_business_ids())) with check (business_id in (select public.user_business_ids()));
create policy "inventory balance scope" on public.inventory_balances for all to authenticated using (business_id in (select public.user_business_ids())) with check (business_id in (select public.user_business_ids()));
create policy "movement scope" on public.inventory_movements for select to authenticated using (business_id in (select public.user_business_ids()));
create policy "purchase scope" on public.purchase_orders for all to authenticated using (business_id in (select public.user_business_ids())) with check (business_id in (select public.user_business_ids()));
create policy "purchase item scope" on public.purchase_order_items for all to authenticated using (exists (select 1 from public.purchase_orders p where p.id = purchase_order_id and p.business_id in (select public.user_business_ids())));
create policy "goods receipt scope" on public.goods_receipts for all to authenticated using (business_id in (select public.user_business_ids())) with check (business_id in (select public.user_business_ids()));
create policy "goods receipt item scope" on public.goods_receipt_items for all to authenticated using (exists (select 1 from public.goods_receipts r where r.id = goods_receipt_id and r.business_id in (select public.user_business_ids())));
create policy "sale scope" on public.sales for all to authenticated using (business_id in (select public.user_business_ids())) with check (business_id in (select public.user_business_ids()));
create policy "sale item scope" on public.sale_items for all to authenticated using (exists (select 1 from public.sales s where s.id = sale_id and s.business_id in (select public.user_business_ids())));
create policy "payment scope" on public.payments for all to authenticated using (business_id in (select public.user_business_ids())) with check (business_id in (select public.user_business_ids()));
create policy "receipt scope" on public.receipts for all to authenticated using (business_id in (select public.user_business_ids())) with check (business_id in (select public.user_business_ids()));
create policy "expense scope" on public.expenses for all to authenticated using (business_id in (select public.user_business_ids())) with check (business_id in (select public.user_business_ids()));
create policy "audit scope" on public.audit_logs for select to authenticated using (business_id in (select public.user_business_ids()));
create policy "idempotency scope" on public.transaction_idempotency for all to authenticated using (business_id in (select public.user_business_ids())) with check (business_id in (select public.user_business_ids()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false;

