-- ============================================================================
-- Toko-Servis (NexService) — Complete Relational Schema, RLS, Storage & RPCs
-- Target: PostgreSQL 17 / Supabase
-- ============================================================================

create schema if not exists private;

-- ============================================================================
-- 1. ENUMS
-- ============================================================================
do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type public.user_role as enum ('super_admin', 'admin', 'kasir', 'teknisi', 'pelanggan');
  end if;
  if not exists (select 1 from pg_type where typname = 'product_category') then
    create type public.product_category as enum ('HP', 'Laptop', 'Aksesoris', 'Sparepart');
  end if;
  if not exists (select 1 from pg_type where typname = 'product_condition') then
    create type public.product_condition as enum ('Baru', 'Second');
  end if;
  if not exists (select 1 from pg_type where typname = 'payment_method') then
    create type public.payment_method as enum ('Tunai', 'QRIS', 'Transfer', 'Cicilan', 'E-Wallet', 'Kartu Kredit');
  end if;
  if not exists (select 1 from pg_type where typname = 'payment_status') then
    create type public.payment_status as enum ('pending', 'paid', 'cancelled');
  end if;
  if not exists (select 1 from pg_type where typname = 'sale_channel') then
    create type public.sale_channel as enum ('kasir', 'online');
  end if;
  if not exists (select 1 from pg_type where typname = 'stock_movement_type') then
    create type public.stock_movement_type as enum ('in', 'sale', 'adjustment');
  end if;
  if not exists (select 1 from pg_type where typname = 'service_status') then
    create type public.service_status as enum (
      'diterima',
      'dicek_teknisi',
      'menunggu_persetujuan',
      'dikerjakan',
      'siap_diambil',
      'diambil',
      'dibatalkan'
    );
  end if;
  if not exists (select 1 from pg_type where typname = 'device_type') then
    create type public.device_type as enum ('HP', 'Laptop', 'Lainnya');
  end if;
end $$;

-- ============================================================================
-- 2. SEQUENCES FOR HUMAN-READABLE CODES
-- ============================================================================
create sequence if not exists public.service_ticket_code_seq start with 2050 increment by 1;
create sequence if not exists public.sale_invoice_seq start with 1001 increment by 1;
create sequence if not exists public.return_code_seq start with 1001 increment by 1;
create sequence if not exists public.claim_code_seq start with 1001 increment by 1;

-- ============================================================================
-- 3. TABLES
-- ============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null unique,
  phone text not null default '',
  city text not null default 'Bandung',
  address text not null default '',
  role public.user_role not null default 'pelanggan',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles (role);
create index if not exists profiles_phone_idx on public.profiles (phone);

create table if not exists public.technicians (
  id bigint generated always as identity primary key,
  profile_id uuid unique references public.profiles(id) on delete set null,
  name text not null unique,
  phone text not null default '',
  specialty text not null default 'HP & Laptop',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id bigint generated always as identity primary key,
  slug text not null unique,
  category public.product_category not null,
  name text not null,
  spec text not null default '',
  description text not null default '',
  condition public.product_condition not null default 'Baru',
  price bigint not null check (price > 0),
  cost_price bigint not null default 0 check (cost_price >= 0),
  stock integer not null default 0 check (stock >= 0),
  low_stock_threshold integer not null default 5 check (low_stock_threshold >= 0),
  warranty_label text not null default 'Garansi Toko 3 Bulan',
  warranty_months integer not null default 3 check (warranty_months >= 0),
  variants jsonb not null default '["Standar"]'::jsonb,
  specs_detail jsonb not null default '[]'::jsonb,
  rating numeric(2,1) not null default 4.8 check (rating >= 0 and rating <= 5),
  sold_count integer not null default 0 check (sold_count >= 0),
  show_in_storefront boolean not null default true,
  image_url text not null default '',
  images jsonb not null default '{"front":"","side":"","back":""}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_category_idx on public.products (category);
create index if not exists products_stock_idx on public.products (stock);
create index if not exists products_storefront_idx on public.products (show_in_storefront, category);

create table if not exists public.stock_movements (
  id bigint generated always as identity primary key,
  product_id bigint not null references public.products(id) on delete cascade,
  movement_type public.stock_movement_type not null,
  quantity_delta integer not null,
  stock_after integer not null check (stock_after >= 0),
  note text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists stock_movements_product_id_idx on public.stock_movements (product_id);
create index if not exists stock_movements_created_by_idx on public.stock_movements (created_by);
create index if not exists stock_movements_created_at_idx on public.stock_movements (created_at desc);

create table if not exists public.service_catalog_prices (
  id bigint generated always as identity primary key,
  device_type public.device_type not null,
  issue_key text not null,
  label text not null,
  starting_price bigint not null default 0 check (starting_price >= 0),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (device_type, issue_key)
);

create table if not exists public.service_tickets (
  id bigint generated always as identity primary key,
  code text not null unique default ('SRV-' || lpad(nextval('public.service_ticket_code_seq')::text, 4, '0')),
  channel text not null default 'walk_in' check (channel in ('walk_in', 'online')),
  customer_id uuid references public.profiles(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  device_type public.device_type not null default 'HP',
  unit_name text not null,
  complaint text not null,
  delivery_method text not null default 'Antar Sendiri ke Toko',
  pickup_address text not null default '',
  return_delivery_method text not null default '' check (return_delivery_method in ('', 'Ambil di Tempat', 'Antar Kurir NexService', 'Kirim via Ekspedisi')),
  return_address text not null default '',
  preferred_payment_method text not null default '' check (preferred_payment_method in ('', 'Tunai', 'Transfer', 'QRIS')),
  scheduled_date date,
  customer_note text not null default '',
  technician_id bigint references public.technicians(id) on delete set null,
  technician_name text not null default '-',
  diagnosis_work text not null default '',
  part_type text not null default 'Cek Diagnosa',
  estimated_cost bigint not null default 0 check (estimated_cost >= 0),
  final_cost bigint not null default 0 check (final_cost >= 0),
  status public.service_status not null default 'diterima',
  photo_url text not null default '',
  photo_note text not null default '',
  warranty_until timestamptz,
  completed_at timestamptz,
  handed_over_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists service_tickets_status_idx on public.service_tickets (status);
create index if not exists service_tickets_channel_idx on public.service_tickets (channel);
create index if not exists service_tickets_customer_id_idx on public.service_tickets (customer_id);
create index if not exists service_tickets_technician_id_idx on public.service_tickets (technician_id);
create index if not exists service_tickets_created_by_idx on public.service_tickets (created_by);
create index if not exists service_tickets_created_at_idx on public.service_tickets (created_at desc);
create index if not exists service_tickets_phone_digits_idx on public.service_tickets (regexp_replace(customer_phone, '\D', '', 'g'));

create table if not exists public.service_ticket_items (
  id bigint generated always as identity primary key,
  ticket_id bigint not null references public.service_tickets(id) on delete cascade,
  label text not null,
  amount bigint not null default 0 check (amount >= 0),
  created_at timestamptz not null default now()
);

create index if not exists service_ticket_items_ticket_id_idx on public.service_ticket_items (ticket_id);

create table if not exists public.service_status_logs (
  id bigint generated always as identity primary key,
  ticket_id bigint not null references public.service_tickets(id) on delete cascade,
  status public.service_status not null,
  note text not null default '',
  actor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists service_status_logs_ticket_id_idx on public.service_status_logs (ticket_id, created_at);
create index if not exists service_status_logs_actor_id_idx on public.service_status_logs (actor_id);

create table if not exists public.service_payments (
  id bigint generated always as identity primary key,
  ticket_id bigint not null unique references public.service_tickets(id) on delete cascade,
  amount bigint not null check (amount >= 0),
  payment_method public.payment_method not null default 'Tunai',
  paid_at timestamptz not null default now(),
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists service_payments_paid_at_idx on public.service_payments (paid_at desc);
create index if not exists service_payments_recorded_by_idx on public.service_payments (recorded_by);

create table if not exists public.sales (
  id bigint generated always as identity primary key,
  invoice_code text not null unique default ('INV-' || lpad(nextval('public.sale_invoice_seq')::text, 4, '0')),
  customer_id uuid references public.profiles(id) on delete set null,
  customer_name text not null default 'Pelanggan Walk-in',
  customer_phone text not null default '',
  channel public.sale_channel not null default 'kasir',
  delivery_method text not null default 'Ambil di Toko',
  shipping_address text not null default '',
  payment_method public.payment_method not null default 'Tunai',
  payment_status public.payment_status not null default 'paid',
  total_amount bigint not null check (total_amount >= 0),
  amount_received bigint not null default 0 check (amount_received >= 0),
  change_amount bigint not null default 0 check (change_amount >= 0),
  warranty_until timestamptz,
  note text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists sales_customer_id_idx on public.sales (customer_id);
create index if not exists sales_created_by_idx on public.sales (created_by);
create index if not exists sales_created_at_idx on public.sales (created_at desc);
create index if not exists sales_channel_status_idx on public.sales (channel, payment_status);

create table if not exists public.sale_items (
  id bigint generated always as identity primary key,
  sale_id bigint not null references public.sales(id) on delete cascade,
  product_id bigint references public.products(id) on delete set null,
  product_name text not null,
  product_category public.product_category not null,
  product_spec text not null default '',
  variant text not null default 'Standar',
  qty integer not null check (qty > 0),
  unit_price bigint not null check (unit_price >= 0),
  unit_cost bigint not null default 0 check (unit_cost >= 0),
  subtotal bigint not null check (subtotal >= 0),
  created_at timestamptz not null default now()
);

create index if not exists sale_items_sale_id_idx on public.sale_items (sale_id);
create index if not exists sale_items_product_id_idx on public.sale_items (product_id);

create table if not exists public.sales_returns (
  id bigint generated always as identity primary key,
  return_code text not null unique default ('RTR-' || lpad(nextval('public.return_code_seq')::text, 4, '0')),
  sale_id bigint not null references public.sales(id) on delete cascade,
  sale_item_id bigint references public.sale_items(id) on delete set null,
  product_id bigint references public.products(id) on delete set null,
  product_name text not null,
  qty integer not null check (qty > 0),
  refund_amount bigint not null check (refund_amount >= 0),
  reason text not null default '',
  restock_item boolean not null default true,
  processed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists sales_returns_sale_id_idx on public.sales_returns (sale_id);
create index if not exists sales_returns_sale_item_id_idx on public.sales_returns (sale_item_id);
create index if not exists sales_returns_product_id_idx on public.sales_returns (product_id);
create index if not exists sales_returns_processed_by_idx on public.sales_returns (processed_by);
create index if not exists sales_returns_created_at_idx on public.sales_returns (created_at desc);

create table if not exists public.warranty_claims (
  id bigint generated always as identity primary key,
  claim_code text not null unique default ('CLM-' || lpad(nextval('public.claim_code_seq')::text, 4, '0')),
  customer_id uuid references public.profiles(id) on delete set null,
  customer_name text not null,
  customer_phone text not null default '',
  source_type text not null check (source_type in ('Produk', 'Servis')),
  reference_code text not null,
  item_name text not null,
  issue text not null,
  status text not null default 'diajukan' check (status in ('diajukan', 'diproses', 'disetujui', 'selesai', 'ditolak')),
  resolution_note text not null default '',
  handled_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists warranty_claims_customer_id_idx on public.warranty_claims (customer_id);
create index if not exists warranty_claims_handled_by_idx on public.warranty_claims (handled_by);
create index if not exists warranty_claims_status_idx on public.warranty_claims (status);
create index if not exists warranty_claims_created_at_idx on public.warranty_claims (created_at desc);

create table if not exists public.financial_reports (
  id bigint generated always as identity primary key,
  report_type text not null check (report_type in ('Laba Rugi', 'Arus Kas', 'Neraca')),
  period_label text not null,
  total_income bigint not null default 0,
  total_expense bigint not null default 0,
  net_amount bigint not null default 0,
  payload jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists financial_reports_created_by_idx on public.financial_reports (created_by);
create index if not exists financial_reports_created_at_idx on public.financial_reports (created_at desc);

-- ============================================================================
-- 4. INTERNAL HELPER FUNCTIONS & TRIGGERS (private schema)
-- ============================================================================

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function private.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'super_admin'
  );
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role in ('super_admin', 'admin')
  );
$$;

create or replace function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role in ('super_admin', 'admin', 'kasir', 'teknisi')
  );
$$;

create or replace function private.can_operate_kasir()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role in ('super_admin', 'admin', 'kasir')
  );
$$;

create or replace function private.can_manage_service()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role in ('super_admin', 'admin', 'teknisi')
  );
$$;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.user_role := 'pelanggan';
  v_raw_role text;
begin
  v_raw_role := coalesce(new.raw_app_meta_data ->> 'role', '');
  if v_raw_role in ('super_admin', 'admin', 'kasir', 'teknisi', 'pelanggan') then
    v_role := v_raw_role::public.user_role;
  end if;

  insert into public.profiles (id, full_name, email, phone, role)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      split_part(coalesce(new.email, ''), '@', 1)
    ),
    lower(coalesce(new.email, '')),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    v_role
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = case when excluded.full_name <> '' then excluded.full_name else public.profiles.full_name end,
        updated_at = now();

  return new;
end;
$$;

create or replace function private.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role then
    if current_user not in ('postgres', 'supabase_admin', 'service_role') then
      if not private.is_admin() then
        raise exception 'Tidak diizinkan mengubah role akun.';
      end if;
      if (old.role = 'super_admin' or new.role = 'super_admin') and not private.is_super_admin() then
        raise exception 'Hanya Super Admin yang dapat mengubah role Super Admin.';
      end if;
    end if;
  end if;
  return new;
end;
$$;

grant usage on schema private to authenticated;
revoke execute on function private.is_super_admin() from public, anon;
revoke execute on function private.is_admin() from public, anon;
revoke execute on function private.is_staff() from public, anon;
revoke execute on function private.can_operate_kasir() from public, anon;
revoke execute on function private.can_manage_service() from public, anon;
grant execute on function private.is_super_admin() to authenticated;
grant execute on function private.is_admin() to authenticated;
grant execute on function private.is_staff() to authenticated;
grant execute on function private.can_operate_kasir() to authenticated;
grant execute on function private.can_manage_service() to authenticated;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

drop trigger if exists trg_profiles_protect_role on public.profiles;
create trigger trg_profiles_protect_role before update on public.profiles
  for each row execute function private.protect_profile_role();

drop trigger if exists trg_technicians_updated_at on public.technicians;
create trigger trg_technicians_updated_at before update on public.technicians
  for each row execute function private.set_updated_at();

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at before update on public.products
  for each row execute function private.set_updated_at();

drop trigger if exists trg_service_catalog_prices_updated_at on public.service_catalog_prices;
create trigger trg_service_catalog_prices_updated_at before update on public.service_catalog_prices
  for each row execute function private.set_updated_at();

drop trigger if exists trg_service_tickets_updated_at on public.service_tickets;
create trigger trg_service_tickets_updated_at before update on public.service_tickets
  for each row execute function private.set_updated_at();

drop trigger if exists trg_sales_updated_at on public.sales;
create trigger trg_sales_updated_at before update on public.sales
  for each row execute function private.set_updated_at();

drop trigger if exists trg_warranty_claims_updated_at on public.warranty_claims;
create trigger trg_warranty_claims_updated_at before update on public.warranty_claims
  for each row execute function private.set_updated_at();

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ============================================================================
-- 5. ROW LEVEL SECURITY (RLS) ON ALL PUBLIC TABLES (STRICT AUTH GATE)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.technicians enable row level security;
alter table public.products enable row level security;
alter table public.stock_movements enable row level security;
alter table public.service_catalog_prices enable row level security;
alter table public.service_tickets enable row level security;
alter table public.service_ticket_items enable row level security;
alter table public.service_status_logs enable row level security;
alter table public.service_payments enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.sales_returns enable row level security;
alter table public.warranty_claims enable row level security;
alter table public.financial_reports enable row level security;

drop policy if exists "profiles_select_own_or_staff" on public.profiles;
create policy "profiles_select_own_or_staff" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_staff()));

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()))
  with check (id = (select auth.uid()) or (select private.is_admin()));

drop policy if exists "technicians_select_staff" on public.technicians;
create policy "technicians_select_staff" on public.technicians
  for select to authenticated
  using ((select private.is_staff()));

drop policy if exists "technicians_insert_admin" on public.technicians;
create policy "technicians_insert_admin" on public.technicians
  for insert to authenticated with check ((select private.is_admin()));

drop policy if exists "technicians_update_admin" on public.technicians;
create policy "technicians_update_admin" on public.technicians
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

drop policy if exists "technicians_delete_admin" on public.technicians;
create policy "technicians_delete_admin" on public.technicians
  for delete to authenticated using ((select private.is_admin()));

drop policy if exists "products_select_authenticated" on public.products;
create policy "products_select_authenticated" on public.products
  for select to authenticated using (true);

drop policy if exists "products_insert_staff" on public.products;
create policy "products_insert_staff" on public.products
  for insert to authenticated with check ((select private.is_staff()));

drop policy if exists "products_update_staff" on public.products;
create policy "products_update_staff" on public.products
  for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));

drop policy if exists "products_delete_admin" on public.products;
create policy "products_delete_admin" on public.products
  for delete to authenticated using ((select private.is_admin()));

drop policy if exists "stock_movements_select_staff" on public.stock_movements;
create policy "stock_movements_select_staff" on public.stock_movements
  for select to authenticated using ((select private.is_staff()));

drop policy if exists "stock_movements_insert_staff" on public.stock_movements;
create policy "stock_movements_insert_staff" on public.stock_movements
  for insert to authenticated with check ((select private.is_staff()));

drop policy if exists "service_catalog_prices_select_authenticated" on public.service_catalog_prices;
create policy "service_catalog_prices_select_authenticated" on public.service_catalog_prices
  for select to authenticated using (is_active = true or (select private.is_staff()));

drop policy if exists "service_catalog_prices_insert_admin" on public.service_catalog_prices;
create policy "service_catalog_prices_insert_admin" on public.service_catalog_prices
  for insert to authenticated with check ((select private.is_admin()));

drop policy if exists "service_catalog_prices_update_admin" on public.service_catalog_prices;
create policy "service_catalog_prices_update_admin" on public.service_catalog_prices
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

drop policy if exists "service_catalog_prices_delete_admin" on public.service_catalog_prices;
create policy "service_catalog_prices_delete_admin" on public.service_catalog_prices
  for delete to authenticated using ((select private.is_admin()));

drop policy if exists "service_tickets_select_owner_or_staff" on public.service_tickets;
create policy "service_tickets_select_owner_or_staff" on public.service_tickets
  for select to authenticated
  using (customer_id = (select auth.uid()) or (select private.is_staff()));

drop policy if exists "service_tickets_insert_staff" on public.service_tickets;
create policy "service_tickets_insert_staff" on public.service_tickets
  for insert to authenticated
  with check ((select private.is_staff()) or customer_id = (select auth.uid()));

drop policy if exists "service_tickets_update_staff" on public.service_tickets;
create policy "service_tickets_update_staff" on public.service_tickets
  for update to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

drop policy if exists "service_tickets_delete_admin" on public.service_tickets;
create policy "service_tickets_delete_admin" on public.service_tickets
  for delete to authenticated using ((select private.is_admin()));

drop policy if exists "service_ticket_items_select_owner_or_staff" on public.service_ticket_items;
create policy "service_ticket_items_select_owner_or_staff" on public.service_ticket_items
  for select to authenticated
  using (
    (select private.is_staff())
    or exists (select 1 from public.service_tickets t where t.id = ticket_id and t.customer_id = (select auth.uid()))
  );

drop policy if exists "service_ticket_items_insert_staff" on public.service_ticket_items;
create policy "service_ticket_items_insert_staff" on public.service_ticket_items
  for insert to authenticated with check ((select private.is_staff()));

drop policy if exists "service_ticket_items_update_staff" on public.service_ticket_items;
create policy "service_ticket_items_update_staff" on public.service_ticket_items
  for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));

drop policy if exists "service_ticket_items_delete_staff" on public.service_ticket_items;
create policy "service_ticket_items_delete_staff" on public.service_ticket_items
  for delete to authenticated using ((select private.is_staff()));

drop policy if exists "service_status_logs_select_owner_or_staff" on public.service_status_logs;
create policy "service_status_logs_select_owner_or_staff" on public.service_status_logs
  for select to authenticated
  using (
    (select private.is_staff())
    or exists (select 1 from public.service_tickets t where t.id = ticket_id and t.customer_id = (select auth.uid()))
  );

drop policy if exists "service_status_logs_insert_staff" on public.service_status_logs;
create policy "service_status_logs_insert_staff" on public.service_status_logs
  for insert to authenticated with check ((select private.is_staff()));

drop policy if exists "service_payments_select_owner_or_staff" on public.service_payments;
create policy "service_payments_select_owner_or_staff" on public.service_payments
  for select to authenticated
  using (
    (select private.is_staff())
    or exists (select 1 from public.service_tickets t where t.id = ticket_id and t.customer_id = (select auth.uid()))
  );

drop policy if exists "service_payments_insert_staff" on public.service_payments;
create policy "service_payments_insert_staff" on public.service_payments
  for insert to authenticated with check ((select private.is_staff()));

drop policy if exists "service_payments_update_staff" on public.service_payments;
create policy "service_payments_update_staff" on public.service_payments
  for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));

drop policy if exists "service_payments_delete_staff" on public.service_payments;
create policy "service_payments_delete_staff" on public.service_payments
  for delete to authenticated using ((select private.is_staff()));

drop policy if exists "sales_select_owner_or_staff" on public.sales;
create policy "sales_select_owner_or_staff" on public.sales
  for select to authenticated
  using (customer_id = (select auth.uid()) or (select private.is_staff()));

drop policy if exists "sales_insert_staff" on public.sales;
create policy "sales_insert_staff" on public.sales
  for insert to authenticated with check ((select private.is_staff()));

drop policy if exists "sales_update_staff" on public.sales;
create policy "sales_update_staff" on public.sales
  for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));

drop policy if exists "sales_delete_admin" on public.sales;
create policy "sales_delete_admin" on public.sales
  for delete to authenticated using ((select private.is_admin()));

drop policy if exists "sale_items_select_owner_or_staff" on public.sale_items;
create policy "sale_items_select_owner_or_staff" on public.sale_items
  for select to authenticated
  using (
    (select private.is_staff())
    or exists (select 1 from public.sales s where s.id = sale_id and s.customer_id = (select auth.uid()))
  );

drop policy if exists "sale_items_insert_staff" on public.sale_items;
create policy "sale_items_insert_staff" on public.sale_items
  for insert to authenticated with check ((select private.is_staff()));

drop policy if exists "sale_items_update_staff" on public.sale_items;
create policy "sale_items_update_staff" on public.sale_items
  for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));

drop policy if exists "sale_items_delete_admin" on public.sale_items;
create policy "sale_items_delete_admin" on public.sale_items
  for delete to authenticated using ((select private.is_admin()));

drop policy if exists "sales_returns_select_staff" on public.sales_returns;
create policy "sales_returns_select_staff" on public.sales_returns
  for select to authenticated using ((select private.is_staff()));

drop policy if exists "sales_returns_insert_kasir" on public.sales_returns;
create policy "sales_returns_insert_kasir" on public.sales_returns
  for insert to authenticated with check ((select private.can_operate_kasir()));

drop policy if exists "sales_returns_delete_admin" on public.sales_returns;
create policy "sales_returns_delete_admin" on public.sales_returns
  for delete to authenticated using ((select private.is_admin()));

drop policy if exists "warranty_claims_select_owner_or_staff" on public.warranty_claims;
create policy "warranty_claims_select_owner_or_staff" on public.warranty_claims
  for select to authenticated
  using (customer_id = (select auth.uid()) or (select private.is_staff()));

drop policy if exists "warranty_claims_insert_owner_or_staff" on public.warranty_claims;
create policy "warranty_claims_insert_owner_or_staff" on public.warranty_claims
  for insert to authenticated
  with check (customer_id = (select auth.uid()) or (select private.is_staff()));

drop policy if exists "warranty_claims_update_staff" on public.warranty_claims;
create policy "warranty_claims_update_staff" on public.warranty_claims
  for update to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

drop policy if exists "warranty_claims_delete_admin" on public.warranty_claims;
create policy "warranty_claims_delete_admin" on public.warranty_claims
  for delete to authenticated using ((select private.is_admin()));

drop policy if exists "financial_reports_select_admin" on public.financial_reports;
create policy "financial_reports_select_admin" on public.financial_reports
  for select to authenticated using ((select private.is_admin()));

drop policy if exists "financial_reports_insert_admin" on public.financial_reports;
create policy "financial_reports_insert_admin" on public.financial_reports
  for insert to authenticated with check ((select private.is_admin()));

drop policy if exists "financial_reports_delete_admin" on public.financial_reports;
create policy "financial_reports_delete_admin" on public.financial_reports
  for delete to authenticated using ((select private.is_admin()));

-- ============================================================================
-- 6. ATOMIC BUSINESS LOGIC & AUTHENTICATED RPCs
-- ============================================================================

create or replace function public.register_customer(
  p_full_name text,
  p_email text,
  p_password text,
  p_phone text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := trim(coalesce(p_full_name, ''));
  v_email text := lower(trim(coalesce(p_email, '')));
  v_phone text := trim(coalesce(p_phone, ''));
  v_digits text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_user_id uuid := gen_random_uuid();
  v_linked_services integer := 0;
begin
  if length(v_name) < 2 then
    raise exception 'Nama lengkap minimal 2 karakter.';
  end if;
  if v_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' then
    raise exception 'Format email tidak valid.';
  end if;
  if length(coalesce(p_password, '')) < 6 then
    raise exception 'Kata sandi minimal 6 karakter.';
  end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then
    raise exception 'Email sudah terdaftar.';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, confirmation_token, recovery_token,
    email_change_token_new, email_change,
    raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, is_sso_user, is_anonymous
  ) values (
    '00000000-0000-0000-0000-000000000000',
    v_user_id, 'authenticated', 'authenticated',
    v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    now(), '', '', '', '',
    '{"provider":"email","providers":["email"],"role":"pelanggan"}'::jsonb,
    jsonb_build_object('full_name', v_name, 'phone', v_phone),
    now(), now(), false, false
  );

  insert into auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) values (
    gen_random_uuid(), v_user_id, v_user_id::text,
    jsonb_build_object('sub', v_user_id::text, 'email', v_email, 'email_verified', true, 'phone_verified', false),
    'email', now(), now(), now()
  );

  if length(v_digits) >= 8 then
    update public.service_tickets
    set customer_id = v_user_id, updated_at = now()
    where customer_id is null
      and regexp_replace(customer_phone, '\D', '', 'g') = v_digits;
    get diagnostics v_linked_services = row_count;

    update public.sales
    set customer_id = v_user_id, updated_at = now()
    where customer_id is null
      and regexp_replace(customer_phone, '\D', '', 'g') = v_digits;

    update public.warranty_claims
    set customer_id = v_user_id, updated_at = now()
    where customer_id is null
      and regexp_replace(customer_phone, '\D', '', 'g') = v_digits;
  end if;

  return jsonb_build_object('id', v_user_id, 'full_name', v_name, 'email', v_email, 'phone', v_phone, 'role', 'pelanggan', 'linked_services', v_linked_services);
end;
$$;

grant execute on function public.register_customer(text, text, text, text) to anon, authenticated;

create or replace function public.create_walkin_customer_account(
  p_full_name text,
  p_email text,
  p_password text,
  p_phone text,
  p_address text default '',
  p_city text default 'Bandung',
  p_ticket_ids bigint[] default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_name text := trim(coalesce(p_full_name, ''));
  v_email text := lower(trim(coalesce(p_email, '')));
  v_phone text := trim(coalesce(p_phone, ''));
  v_address text := trim(coalesce(p_address, ''));
  v_city text := coalesce(nullif(trim(coalesce(p_city, '')), ''), 'Bandung');
  v_digits text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_user_id uuid := gen_random_uuid();
  v_linked_services integer := 0;
  v_linked_sales integer := 0;
  v_linked_claims integer := 0;
  v_ticket_codes jsonb := '[]'::jsonb;
begin
  if v_uid is null or not private.is_admin() then
    raise exception 'Akses ditolak: hanya Super Admin atau Admin yang dapat membuatkan akun pelanggan.';
  end if;
  if length(v_name) < 2 then
    raise exception 'Nama lengkap minimal 2 karakter.';
  end if;
  if v_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' then
    raise exception 'Format email tidak valid.';
  end if;
  if length(coalesce(p_password, '')) < 6 then
    raise exception 'Kata sandi minimal 6 karakter.';
  end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then
    raise exception 'Email sudah terdaftar di sistem.';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, confirmation_token, recovery_token,
    email_change_token_new, email_change,
    raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, is_sso_user, is_anonymous
  ) values (
    '00000000-0000-0000-0000-000000000000',
    v_user_id, 'authenticated', 'authenticated',
    v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    now(), '', '', '', '',
    '{"provider":"email","providers":["email"],"role":"pelanggan"}'::jsonb,
    jsonb_build_object('full_name', v_name, 'phone', v_phone),
    now(), now(), false, false
  );

  insert into auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) values (
    gen_random_uuid(), v_user_id, v_user_id::text,
    jsonb_build_object('sub', v_user_id::text, 'email', v_email, 'email_verified', true, 'phone_verified', false),
    'email', now(), now(), now()
  );

  update public.profiles
  set full_name = v_name,
      phone = v_phone,
      address = v_address,
      city = v_city,
      updated_at = now()
  where id = v_user_id;

  with linked as (
    update public.service_tickets
    set customer_id = v_user_id, updated_at = now()
    where customer_id is null
      and (
        (length(v_digits) >= 8 and regexp_replace(customer_phone, '\D', '', 'g') = v_digits)
        or (p_ticket_ids is not null and id = any(p_ticket_ids))
      )
    returning code
  )
  select count(*)::integer, coalesce(jsonb_agg(code order by code), '[]'::jsonb)
  into v_linked_services, v_ticket_codes
  from linked;

  if length(v_digits) >= 8 then
    update public.sales
    set customer_id = v_user_id, updated_at = now()
    where customer_id is null
      and regexp_replace(customer_phone, '\D', '', 'g') = v_digits;
    get diagnostics v_linked_sales = row_count;

    update public.warranty_claims
    set customer_id = v_user_id, updated_at = now()
    where customer_id is null
      and regexp_replace(customer_phone, '\D', '', 'g') = v_digits;
    get diagnostics v_linked_claims = row_count;
  end if;

  return jsonb_build_object(
    'id', v_user_id,
    'full_name', v_name,
    'email', v_email,
    'phone', v_phone,
    'address', v_address,
    'city', v_city,
    'role', 'pelanggan',
    'linked_services', v_linked_services,
    'linked_sales', v_linked_sales,
    'linked_claims', v_linked_claims,
    'ticket_codes', v_ticket_codes
  );
end;
$$;

revoke execute on function public.create_walkin_customer_account(text, text, text, text, text, text, bigint[]) from public, anon;
grant execute on function public.create_walkin_customer_account(text, text, text, text, text, text, bigint[]) to authenticated;

create or replace function public.get_public_queue_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.service_tickets where status not in ('diambil', 'dibatalkan');
$$;

revoke execute on function public.get_public_queue_count() from public, anon;
grant execute on function public.get_public_queue_count() to authenticated;

create or replace function public.lookup_service_ticket(p_query text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_raw text := trim(coalesce(p_query, ''));
  v_code text;
  v_digits text;
  v_ticket public.service_tickets%rowtype;
  v_items jsonb;
  v_logs jsonb;
  v_masked_name text;
  v_name_len integer;
  v_is_owner boolean := false;
  v_can_view_pii boolean := false;
begin
  if v_raw = '' then return null; end if;

  v_code := regexp_replace(upper(v_raw), '^#', '');
  v_code := regexp_replace(v_code, '^NX', 'SRV');
  v_digits := regexp_replace(v_raw, '\D', '', 'g');

  select * into v_ticket
  from public.service_tickets
  where upper(code) = v_code
     or (length(v_digits) >= 9 and regexp_replace(customer_phone, '\D', '', 'g') = v_digits)
  order by created_at desc
  limit 1;

  if not found then return null; end if;

  v_is_owner := (v_uid is not null and v_ticket.customer_id is not null and v_ticket.customer_id = v_uid);
  v_can_view_pii := v_is_owner or private.is_staff();

  v_name_len := char_length(trim(v_ticket.customer_name));
  if v_name_len <= 2 then
    v_masked_name := left(trim(v_ticket.customer_name), 1) || '*';
  else
    v_masked_name := left(trim(v_ticket.customer_name), 1)
      || repeat('*', greatest(2, v_name_len - 2))
      || right(trim(v_ticket.customer_name), 1);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', label, 'amount', amount) order by id), '[]'::jsonb)
  into v_items from public.service_ticket_items where ticket_id = v_ticket.id;

  select coalesce(jsonb_agg(jsonb_build_object('status', status, 'note', note, 'created_at', created_at) order by created_at asc, id asc), '[]'::jsonb)
  into v_logs from public.service_status_logs where ticket_id = v_ticket.id;

  return jsonb_build_object(
    'code', v_ticket.code,
    'channel', v_ticket.channel,
    'can_decide', v_is_owner,
    'unit_name', v_ticket.unit_name,
    'device_type', v_ticket.device_type,
    'customer_masked', v_masked_name,
    'customer_name', case when v_can_view_pii then v_ticket.customer_name else '' end,
    'customer_phone', case when v_can_view_pii then v_ticket.customer_phone else '' end,
    'complaint', v_ticket.complaint,
    'delivery_method', v_ticket.delivery_method,
    'pickup_address', case when v_can_view_pii then v_ticket.pickup_address else '' end,
    'return_delivery_method', v_ticket.return_delivery_method,
    'return_address', case when v_can_view_pii then v_ticket.return_address else '' end,
    'preferred_payment_method', v_ticket.preferred_payment_method,
    'technician_name', v_ticket.technician_name,
    'diagnosis_work', v_ticket.diagnosis_work,
    'part_type', v_ticket.part_type,
    'estimated_cost', v_ticket.estimated_cost,
    'final_cost', v_ticket.final_cost,
    'status', v_ticket.status,
    'photo_url', v_ticket.photo_url,
    'photo_note', v_ticket.photo_note,
    'warranty_until', v_ticket.warranty_until,
    'created_at', v_ticket.created_at,
    'completed_at', v_ticket.completed_at,
    'handed_over_at', v_ticket.handed_over_at,
    'items', v_items,
    'logs', v_logs
  );
end;
$$;

revoke execute on function public.lookup_service_ticket(text) from public, anon;
grant execute on function public.lookup_service_ticket(text) to authenticated;

drop function if exists public.respond_service_approval(text, text);

create or replace function public.respond_service_approval(
  p_code text,
  p_decision text,
  p_return_delivery_method text default null,
  p_return_address text default '',
  p_payment_method text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_code text := regexp_replace(upper(trim(coalesce(p_code, ''))), '^#', '');
  v_ticket public.service_tickets%rowtype;
  v_next_status public.service_status;
  v_note text;
  v_return_delivery text;
  v_return_address text;
  v_pay_method text;
begin
  if v_uid is null then raise exception 'Silakan login terlebih dahulu.'; end if;
  v_code := regexp_replace(v_code, '^NX', 'SRV');
  if p_decision not in ('approve', 'reject') then raise exception 'Keputusan tidak valid.'; end if;

  select * into v_ticket from public.service_tickets where upper(code) = v_code for update;
  if not found then raise exception 'Tiket servis tidak ditemukan.'; end if;

  if v_ticket.channel = 'online' and v_ticket.customer_id is not null and v_ticket.customer_id <> v_uid then
    raise exception 'Persetujuan biaya tiket booking servis online hanya dapat dilakukan langsung oleh pelanggan.';
  end if;
  if not private.is_staff() and v_ticket.customer_id is not null and v_ticket.customer_id <> v_uid then
    raise exception 'Anda hanya dapat menyetujui atau menolak tiket servis milik Anda sendiri.';
  end if;
  if v_ticket.status <> 'menunggu_persetujuan' then
    raise exception 'Tiket ini tidak sedang menunggu persetujuan biaya.';
  end if;

  if p_decision = 'approve' then
    v_return_delivery := coalesce(nullif(trim(coalesce(p_return_delivery_method, '')), ''), 'Ambil di Tempat');
    if v_return_delivery not in ('Ambil di Tempat', 'Antar Kurir NexService', 'Kirim via Ekspedisi') then
      raise exception 'Metode pengantaran selesai servis tidak valid.';
    end if;

    v_return_address := trim(coalesce(p_return_address, ''));
    if v_return_delivery in ('Antar Kurir NexService', 'Kirim via Ekspedisi') then
      if char_length(v_return_address) < 5 then
        raise exception 'Alamat pengiriman wajib diisi lengkap untuk pengantaran kurir atau ekspedisi.';
      end if;
    else
      v_return_address := '';
    end if;

    v_pay_method := coalesce(
      nullif(trim(coalesce(p_payment_method, '')), ''),
      case when v_return_delivery = 'Kirim via Ekspedisi' then 'Transfer' else 'Tunai' end
    );
    if v_pay_method not in ('Tunai', 'Transfer', 'QRIS') then
      raise exception 'Metode pembayaran tidak valid.';
    end if;
    if v_return_delivery = 'Kirim via Ekspedisi' and v_pay_method = 'Tunai' then
      raise exception 'Pengiriman via ekspedisi hanya mendukung pembayaran Transfer atau QRIS.';
    end if;

    v_next_status := 'dikerjakan';
    v_note := case
      when v_ticket.channel = 'walk_in' and private.is_staff() then
        'Pelanggan (datang ke toko) menyetujui biaya perbaikan'
      else
        'Pelanggan menyetujui biaya perbaikan (' || v_return_delivery || ' · ' || v_pay_method || ')'
    end;

    update public.service_tickets
    set status = v_next_status,
        return_delivery_method = v_return_delivery,
        return_address = v_return_address,
        preferred_payment_method = v_pay_method,
        updated_at = now()
    where id = v_ticket.id;
  else
    v_next_status := 'dibatalkan';
    v_note := case
      when v_ticket.channel = 'walk_in' and private.is_staff() then 'Pelanggan (datang ke toko) menolak biaya perbaikan'
      else 'Pelanggan menolak biaya perbaikan'
    end;

    update public.service_tickets set status = v_next_status, updated_at = now() where id = v_ticket.id;
  end if;

  insert into public.service_status_logs (ticket_id, status, note, actor_id) values (v_ticket.id, v_next_status, v_note, v_uid);

  return public.lookup_service_ticket(v_ticket.code);
end;
$$;

revoke execute on function public.respond_service_approval(text, text, text, text, text) from public, anon;
grant execute on function public.respond_service_approval(text, text, text, text, text) to authenticated;

drop function if exists public.create_service_ticket(text, text, text, text, public.device_type, text, text, date, text, bigint, text, text);

create or replace function public.create_service_ticket(
  p_customer_name text,
  p_customer_phone text,
  p_unit_name text,
  p_complaint text,
  p_device_type public.device_type default 'HP',
  p_delivery_method text default 'Antar Sendiri ke Toko',
  p_pickup_address text default '',
  p_scheduled_date date default null,
  p_customer_note text default '',
  p_estimated_cost bigint default 0,
  p_photo_url text default '',
  p_photo_note text default '',
  p_return_delivery_method text default 'Ambil di Tempat',
  p_return_address text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_is_staff boolean := false;
  v_channel text := 'walk_in';
  v_customer_id uuid := null;
  v_digits text := regexp_replace(coalesce(p_customer_phone, ''), '\D', '', 'g');
  v_return_delivery text;
  v_return_address text;
  v_ticket public.service_tickets%rowtype;
begin
  if v_uid is null then raise exception 'Silakan login terlebih dahulu.'; end if;
  if exists (select 1 from public.profiles where id = v_uid and role = 'kasir') then
    raise exception 'Akses ditolak: kasir tidak dapat membuat tiket servis.';
  end if;
  if trim(coalesce(p_customer_name, '')) = '' or trim(coalesce(p_unit_name, '')) = '' or trim(coalesce(p_complaint, '')) = '' then
    raise exception 'Nama pelanggan, perangkat, dan keluhan wajib diisi.';
  end if;

  v_return_delivery := coalesce(nullif(trim(coalesce(p_return_delivery_method, '')), ''), 'Ambil di Tempat');
  if v_return_delivery not in ('Ambil di Tempat', 'Antar Kurir NexService', 'Kirim via Ekspedisi') then
    raise exception 'Metode pengambilan selesai servis tidak valid.';
  end if;

  if v_return_delivery in ('Antar Kurir NexService', 'Kirim via Ekspedisi') then
    v_return_address := coalesce(nullif(trim(coalesce(p_return_address, '')), ''), trim(coalesce(p_pickup_address, '')));
    if char_length(v_return_address) < 5 then
      raise exception 'Alamat pengiriman unit selesai wajib diisi lengkap untuk kurir atau ekspedisi.';
    end if;
  else
    v_return_address := '';
  end if;

  v_is_staff := private.can_manage_service();
  v_channel := case when v_is_staff then 'walk_in' else 'online' end;
  if not v_is_staff then
    v_customer_id := v_uid;
    if trim(coalesce(p_customer_phone, '')) <> '' then
      update public.profiles set phone = trim(p_customer_phone), updated_at = now()
      where id = v_uid and coalesce(phone, '') = '';
    end if;
  elsif length(v_digits) >= 9 then
    select id into v_customer_id from public.profiles
    where role = 'pelanggan' and regexp_replace(phone, '\D', '', 'g') = v_digits limit 1;
  end if;

  insert into public.service_tickets (
    channel, customer_id, customer_name, customer_phone, device_type, unit_name, complaint,
    delivery_method, pickup_address, return_delivery_method, return_address,
    scheduled_date, customer_note, estimated_cost,
    photo_url, photo_note, status, created_by
  )
  values (
    v_channel, v_customer_id, trim(p_customer_name), trim(p_customer_phone), coalesce(p_device_type, 'HP'),
    trim(p_unit_name), trim(p_complaint),
    coalesce(nullif(trim(p_delivery_method), ''), 'Antar Sendiri ke Toko'),
    coalesce(trim(p_pickup_address), ''),
    v_return_delivery,
    v_return_address,
    p_scheduled_date, coalesce(trim(p_customer_note), ''),
    greatest(0, coalesce(p_estimated_cost, 0)), coalesce(trim(p_photo_url), ''),
    coalesce(nullif(trim(p_photo_note), ''), 'Catatan penerimaan: ' || trim(p_complaint)),
    'diterima', v_uid
  )
  returning * into v_ticket;

  insert into public.service_status_logs (ticket_id, status, note, actor_id)
  values (
    v_ticket.id, 'diterima',
    case when v_is_staff then 'Unit diterima di toko (' || v_return_delivery || ')' else 'Booking online dibuat oleh pelanggan (' || v_return_delivery || ')' end,
    v_uid
  );

  return jsonb_build_object(
    'id', v_ticket.id, 'code', v_ticket.code, 'channel', v_ticket.channel, 'status', v_ticket.status,
    'unit_name', v_ticket.unit_name, 'customer_name', v_ticket.customer_name,
    'return_delivery_method', v_ticket.return_delivery_method, 'return_address', v_ticket.return_address,
    'estimated_cost', v_ticket.estimated_cost, 'created_at', v_ticket.created_at
  );
end;
$$;

revoke execute on function public.create_service_ticket(text, text, text, text, public.device_type, text, text, date, text, bigint, text, text, text, text) from public, anon;
grant execute on function public.create_service_ticket(text, text, text, text, public.device_type, text, text, date, text, bigint, text, text, text, text) to authenticated;

drop function if exists public.process_pos_sale(jsonb, public.payment_method, bigint, text, text);

create or replace function public.process_pos_sale(
  p_items jsonb,
  p_payment_method public.payment_method,
  p_amount_received bigint default null,
  p_customer_name text default 'Pelanggan Walk-in',
  p_customer_phone text default '',
  p_note text default ''
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty integer;
  v_total bigint := 0;
  v_received bigint;
  v_change bigint;
  v_sale public.sales%rowtype;
  v_max_warranty integer := 0;
  v_new_stock integer;
  v_customer_id uuid := null;
  v_digits text := regexp_replace(coalesce(p_customer_phone, ''), '\D', '', 'g');
  v_note text := trim(coalesce(p_note, ''));
begin
  if v_uid is null or not private.can_operate_kasir() then
    raise exception 'Akses ditolak: hanya Super Admin, Admin, atau Kasir yang dapat memproses transaksi kasir.';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Keranjang belanja tidak boleh kosong.';
  end if;

  if length(v_digits) >= 8 then
    select id into v_customer_id from public.profiles
    where role = 'pelanggan' and regexp_replace(phone, '\D', '', 'g') = v_digits
    limit 1;
  end if;

  for v_item in select value from jsonb_array_elements(p_items) order by (value ->> 'product_id')::bigint loop
    v_qty := coalesce((v_item ->> 'qty')::integer, 0);
    if v_qty <= 0 then raise exception 'Jumlah barang harus lebih dari 0.'; end if;
    select * into v_product from public.products where id = (v_item ->> 'product_id')::bigint for update;
    if not found then raise exception 'Produk tidak ditemukan (ID: %).', (v_item ->> 'product_id'); end if;
    if v_product.stock < v_qty then raise exception 'Stok % tidak mencukupi (tersisa %).', v_product.name, v_product.stock; end if;
    v_total := v_total + (v_product.price * v_qty);
    if v_product.warranty_months > v_max_warranty then v_max_warranty := v_product.warranty_months; end if;
  end loop;

  v_received := case when p_payment_method = 'Tunai' and p_amount_received is not null then p_amount_received else v_total end;
  if v_received < v_total then raise exception 'Uang diterima kurang dari total pembayaran.'; end if;
  v_change := v_received - v_total;

  insert into public.sales (
    customer_id, customer_name, customer_phone, channel, delivery_method, payment_method, payment_status,
    total_amount, amount_received, change_amount, warranty_until, note, created_by
  ) values (
    v_customer_id,
    coalesce(nullif(trim(p_customer_name), ''), 'Pelanggan Walk-in'), coalesce(trim(p_customer_phone), ''),
    'kasir', 'Ambil di Toko', p_payment_method, 'paid', v_total, v_received, v_change,
    case when v_max_warranty > 0 then now() + make_interval(months => v_max_warranty) else null end,
    v_note, v_uid
  ) returning * into v_sale;

  for v_item in select value from jsonb_array_elements(p_items) order by (value ->> 'product_id')::bigint loop
    v_qty := (v_item ->> 'qty')::integer;
    select * into v_product from public.products where id = (v_item ->> 'product_id')::bigint;
    v_new_stock := v_product.stock - v_qty;

    update public.products set stock = v_new_stock, sold_count = sold_count + v_qty, updated_at = now() where id = v_product.id;

    insert into public.sale_items (
      sale_id, product_id, product_name, product_category, product_spec, variant, qty, unit_price, unit_cost, subtotal
    ) values (
      v_sale.id, v_product.id, v_product.name, v_product.category, v_product.spec,
      coalesce(nullif(trim(v_item ->> 'variant'), ''), 'Standar'), v_qty, v_product.price,
      case when v_product.cost_price > 0 then v_product.cost_price else round(v_product.price * 0.75)::bigint end,
      v_product.price * v_qty
    );

    insert into public.stock_movements (product_id, movement_type, quantity_delta, stock_after, note, created_by)
    values (v_product.id, 'sale', -v_qty, v_new_stock, 'Penjualan kasir ' || v_sale.invoice_code, v_uid);
  end loop;

  return jsonb_build_object(
    'id', v_sale.id, 'invoice_code', v_sale.invoice_code, 'customer_id', v_sale.customer_id,
    'total_amount', v_sale.total_amount, 'amount_received', v_sale.amount_received,
    'change_amount', v_sale.change_amount, 'payment_method', v_sale.payment_method,
    'note', v_sale.note, 'created_at', v_sale.created_at
  );
end;
$$;

revoke execute on function public.process_pos_sale(jsonb, public.payment_method, bigint, text, text, text) from public, anon;
grant execute on function public.process_pos_sale(jsonb, public.payment_method, bigint, text, text, text) to authenticated;

create or replace function public.create_online_order(
  p_product_id bigint,
  p_qty integer,
  p_variant text,
  p_customer_name text,
  p_customer_phone text,
  p_delivery_method text default 'Kurir / Kirim',
  p_shipping_address text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_product public.products%rowtype;
  v_total bigint;
  v_sale public.sales%rowtype;
  v_delivery text := 'Kurir / Kirim';
  v_address text := trim(coalesce(p_shipping_address, ''));
begin
  if v_uid is null then raise exception 'Silakan login terlebih dahulu.'; end if;
  if p_qty is null or p_qty <= 0 then raise exception 'Jumlah pesanan harus minimal 1.'; end if;
  if trim(coalesce(p_customer_name, '')) = '' or trim(coalesce(p_customer_phone, '')) = '' then
    raise exception 'Nama lengkap dan nomor WhatsApp wajib diisi.';
  end if;
  if length(v_address) < 5 then
    raise exception 'Alamat pengiriman wajib diisi lengkap untuk pengiriman via kurir.';
  end if;

  select * into v_product from public.products where id = p_product_id;
  if not found then raise exception 'Produk tidak ditemukan.'; end if;
  if v_product.stock < p_qty then raise exception 'Stok % tidak mencukupi (tersisa % unit).', v_product.name, v_product.stock; end if;

  v_total := v_product.price * p_qty;

  update public.profiles set address = v_address, updated_at = now()
  where id = v_uid and coalesce(address, '') = '';

  -- Stock is NOT deducted until Kasir/Admin confirms the order
  insert into public.sales (
    customer_id, customer_name, customer_phone, channel, delivery_method, shipping_address, payment_method, payment_status,
    total_amount, amount_received, change_amount, warranty_until, created_by
  ) values (
    v_uid, trim(p_customer_name), trim(p_customer_phone), 'online',
    v_delivery, v_address, 'Transfer', 'pending',
    v_total, 0, 0,
    case when v_product.warranty_months > 0 then now() + make_interval(months => v_product.warranty_months) else null end,
    v_uid
  ) returning * into v_sale;

  insert into public.sale_items (
    sale_id, product_id, product_name, product_category, product_spec, variant, qty, unit_price, unit_cost, subtotal
  ) values (
    v_sale.id, v_product.id, v_product.name, v_product.category, v_product.spec,
    coalesce(nullif(trim(p_variant), ''), 'Standar'), p_qty, v_product.price,
    case when v_product.cost_price > 0 then v_product.cost_price else round(v_product.price * 0.75)::bigint end,
    v_total
  );

  return jsonb_build_object(
    'id', v_sale.id, 'invoice_code', v_sale.invoice_code, 'product_name', v_product.name,
    'variant', coalesce(nullif(trim(p_variant), ''), 'Standar'), 'qty', p_qty, 'total_amount', v_total,
    'delivery_method', v_sale.delivery_method, 'shipping_address', v_sale.shipping_address,
    'payment_status', v_sale.payment_status, 'created_at', v_sale.created_at
  );
end;
$$;

revoke execute on function public.create_online_order(bigint, integer, text, text, text, text, text) from public, anon;
grant execute on function public.create_online_order(bigint, integer, text, text, text, text, text) to authenticated;

drop function if exists public.handover_service_ticket(bigint, public.payment_method);

create or replace function public.handover_service_ticket(
  p_ticket_id bigint,
  p_payment_method public.payment_method default 'Tunai',
  p_note text default ''
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_ticket public.service_tickets%rowtype;
  v_amount bigint;
  v_warranty timestamptz := now() + interval '30 days';
  v_note text := trim(coalesce(p_note, ''));
begin
  if v_uid is null or not private.can_operate_kasir() then
    raise exception 'Akses ditolak: hanya Super Admin, Admin, atau Kasir yang dapat memproses pembayaran servis.';
  end if;
  select * into v_ticket from public.service_tickets where id = p_ticket_id for update;
  if not found then raise exception 'Tiket servis tidak ditemukan.'; end if;
  if v_ticket.status = 'diambil' then raise exception 'Unit sudah diserahkan sebelumnya.'; end if;

  v_amount := case when v_ticket.final_cost > 0 then v_ticket.final_cost else v_ticket.estimated_cost end;

  update public.service_tickets
  set status = 'diambil', handed_over_at = now(), completed_at = coalesce(completed_at, now()),
      warranty_until = v_warranty, updated_at = now()
  where id = v_ticket.id;

  insert into public.service_payments (ticket_id, amount, payment_method, paid_at, recorded_by)
  values (v_ticket.id, v_amount, p_payment_method, now(), v_uid)
  on conflict (ticket_id) do update
    set amount = excluded.amount, payment_method = excluded.payment_method,
        paid_at = excluded.paid_at, recorded_by = excluded.recorded_by;

  insert into public.service_status_logs (ticket_id, status, note, actor_id)
  values (
    v_ticket.id, 'diambil',
    'Unit diserahkan ke pelanggan dan pembayaran Rp ' || v_amount || ' diterima (' || p_payment_method::text ||
    case when v_note <> '' then ' · ' || v_note else '' end || ')',
    v_uid
  );

  return jsonb_build_object(
    'id', v_ticket.id, 'code', v_ticket.code, 'status', 'diambil',
    'amount', v_amount, 'payment_method', p_payment_method, 'note', v_note, 'warranty_until', v_warranty
  );
end;
$$;

revoke execute on function public.handover_service_ticket(bigint, public.payment_method, text) from public, anon;
grant execute on function public.handover_service_ticket(bigint, public.payment_method, text) to authenticated;

create or replace function public.restock_product(
  p_product_id bigint,
  p_amount integer,
  p_note text default 'Stok masuk'
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_product public.products%rowtype;
  v_new_stock integer;
begin
  if v_uid is null or not private.can_operate_kasir() then
    raise exception 'Akses ditolak: hanya Super Admin, Admin, atau Kasir yang dapat menambah stok.';
  end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Jumlah stok masuk harus lebih dari 0.'; end if;

  select * into v_product from public.products where id = p_product_id for update;
  if not found then raise exception 'Produk tidak ditemukan.'; end if;

  v_new_stock := v_product.stock + p_amount;
  update public.products set stock = v_new_stock, updated_at = now() where id = v_product.id;

  insert into public.stock_movements (product_id, movement_type, quantity_delta, stock_after, note, created_by)
  values (v_product.id, 'in', p_amount, v_new_stock, coalesce(nullif(trim(p_note), ''), 'Stok masuk'), v_uid);

  return jsonb_build_object('id', v_product.id, 'stock', v_new_stock);
end;
$$;

revoke execute on function public.restock_product(bigint, integer, text) from public, anon;
grant execute on function public.restock_product(bigint, integer, text) to authenticated;

create or replace function public.process_sale_return(
  p_sale_item_id bigint,
  p_qty integer,
  p_reason text,
  p_restock boolean default true
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_item public.sale_items%rowtype;
  v_sale public.sales%rowtype;
  v_already_returned integer := 0;
  v_refund bigint;
  v_ret public.sales_returns%rowtype;
  v_product public.products%rowtype;
  v_new_stock integer;
begin
  if v_uid is null or not private.can_operate_kasir() then
    raise exception 'Akses ditolak: hanya Super Admin, Admin, atau Kasir yang dapat memproses retur barang.';
  end if;
  if p_qty is null or p_qty <= 0 then
    raise exception 'Jumlah barang yang diretur harus minimal 1.';
  end if;
  if trim(coalesce(p_reason, '')) = '' then
    raise exception 'Alasan pengembalian barang wajib diisi.';
  end if;

  select * into v_item from public.sale_items where id = p_sale_item_id for update;
  if not found then
    raise exception 'Item transaksi tidak ditemukan.';
  end if;

  select * into v_sale from public.sales where id = v_item.sale_id;
  if not found then
    raise exception 'Transaksi penjualan tidak ditemukan.';
  end if;

  select coalesce(sum(qty), 0) into v_already_returned
  from public.sales_returns
  where sale_item_id = v_item.id;

  if (v_already_returned + p_qty) > v_item.qty then
    raise exception 'Jumlah retur melebihi sisa item transaksi (maksimal % unit lagi).', (v_item.qty - v_already_returned);
  end if;

  v_refund := v_item.unit_price * p_qty;

  insert into public.sales_returns (
    sale_id, sale_item_id, product_id, product_name, qty, refund_amount, reason, restock_item, processed_by
  ) values (
    v_sale.id, v_item.id, v_item.product_id, v_item.product_name, p_qty, v_refund,
    trim(p_reason), coalesce(p_restock, true), v_uid
  ) returning * into v_ret;

  if coalesce(p_restock, true) and v_item.product_id is not null then
    select * into v_product from public.products where id = v_item.product_id for update;
    if found then
      v_new_stock := v_product.stock + p_qty;
      update public.products
      set stock = v_new_stock,
          sold_count = greatest(0, sold_count - p_qty),
          updated_at = now()
      where id = v_product.id;

      insert into public.stock_movements (product_id, movement_type, quantity_delta, stock_after, note, created_by)
      values (v_product.id, 'in', p_qty, v_new_stock, 'Retur Barang #' || v_ret.return_code || ' (' || v_sale.invoice_code || ')', v_uid);
    end if;
  end if;

  return jsonb_build_object(
    'id', v_ret.id,
    'return_code', v_ret.return_code,
    'invoice_code', v_sale.invoice_code,
    'product_name', v_ret.product_name,
    'qty', v_ret.qty,
    'refund_amount', v_ret.refund_amount,
    'restock_item', v_ret.restock_item,
    'created_at', v_ret.created_at
  );
end;
$$;

revoke execute on function public.process_sale_return(bigint, integer, text, boolean) from public, anon;
grant execute on function public.process_sale_return(bigint, integer, text, boolean) to authenticated;

drop function if exists public.resolve_online_order(bigint, text, public.payment_method);

create or replace function public.resolve_online_order(
  p_sale_id bigint,
  p_decision text,
  p_payment_method public.payment_method default null,
  p_note text default ''
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_sale public.sales%rowtype;
  v_item record;
  v_product public.products%rowtype;
  v_new_stock integer;
  v_method public.payment_method;
  v_note text := trim(coalesce(p_note, ''));
begin
  if v_uid is null or not private.can_operate_kasir() then
    raise exception 'Akses ditolak: hanya Super Admin, Admin, atau Kasir yang dapat mengonfirmasi pesanan.';
  end if;
  if p_decision not in ('approve', 'reject') then
    raise exception 'Keputusan tidak valid.';
  end if;

  select * into v_sale from public.sales where id = p_sale_id for update;
  if not found then raise exception 'Pesanan tidak ditemukan.'; end if;
  if v_sale.channel <> 'online' then raise exception 'Transaksi ini bukan pesanan online pelanggan.'; end if;
  if v_sale.payment_status <> 'pending' then
    raise exception 'Pesanan ini sudah diproses sebelumnya (%).', v_sale.payment_status;
  end if;

  if p_decision = 'approve' then
    for v_item in
      select product_id, product_name, qty from public.sale_items
      where sale_id = v_sale.id and product_id is not null order by product_id
    loop
      select * into v_product from public.products where id = v_item.product_id for update;
      if not found then raise exception 'Produk % sudah tidak tersedia.', v_item.product_name; end if;
      if v_product.stock < v_item.qty then
        raise exception 'Stok % tidak mencukupi (tersisa % unit).', v_product.name, v_product.stock;
      end if;
    end loop;

    for v_item in
      select product_id, qty from public.sale_items
      where sale_id = v_sale.id and product_id is not null order by product_id
    loop
      select * into v_product from public.products where id = v_item.product_id;
      v_new_stock := v_product.stock - v_item.qty;
      update public.products
      set stock = v_new_stock, sold_count = sold_count + v_item.qty, updated_at = now()
      where id = v_product.id;

      insert into public.stock_movements (product_id, movement_type, quantity_delta, stock_after, note, created_by)
      values (v_product.id, 'sale', -v_item.qty, v_new_stock, 'Konfirmasi pesanan online ' || v_sale.invoice_code, v_uid);
    end loop;

    v_method := coalesce(p_payment_method, v_sale.payment_method, 'Transfer'::public.payment_method);
    update public.sales
    set payment_status = 'paid',
        payment_method = v_method,
        note = case when v_note <> '' then v_note else note end,
        amount_received = total_amount,
        change_amount = 0,
        updated_at = now()
    where id = v_sale.id;

    return jsonb_build_object(
      'id', v_sale.id, 'invoice_code', v_sale.invoice_code, 'payment_status', 'paid',
      'payment_method', v_method, 'note', v_note, 'total_amount', v_sale.total_amount
    );
  else
    update public.sales set payment_status = 'cancelled', updated_at = now() where id = v_sale.id;

    return jsonb_build_object(
      'id', v_sale.id, 'invoice_code', v_sale.invoice_code, 'payment_status', 'cancelled',
      'total_amount', v_sale.total_amount
    );
  end if;
end;
$$;

revoke execute on function public.resolve_online_order(bigint, text, public.payment_method, text) from public, anon;
grant execute on function public.resolve_online_order(bigint, text, public.payment_method, text) to authenticated;

-- ============================================================================
-- 7. SUPABASE STORAGE BUCKET & ACCESS POLICIES
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('service-photos', 'service-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "service_photos_public_read" on storage.objects;
create policy "service_photos_public_read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'service-photos');

drop policy if exists "service_photos_staff_insert" on storage.objects;
create policy "service_photos_staff_insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'service-photos' and (select private.is_staff()));

drop policy if exists "service_photos_staff_update" on storage.objects;
create policy "service_photos_staff_update" on storage.objects
  for update to authenticated using (bucket_id = 'service-photos' and (select private.is_staff()))
  with check (bucket_id = 'service-photos' and (select private.is_staff()));

drop policy if exists "service_photos_staff_delete" on storage.objects;
create policy "service_photos_staff_delete" on storage.objects
  for delete to authenticated using (bucket_id = 'service-photos' and (select private.is_staff()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-photos', 'product-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "product_photos_public_read" on storage.objects;
create policy "product_photos_public_read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'product-photos');

drop policy if exists "product_photos_staff_insert" on storage.objects;
create policy "product_photos_staff_insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'product-photos' and (select private.is_staff()));

drop policy if exists "product_photos_staff_update" on storage.objects;
create policy "product_photos_staff_update" on storage.objects
  for update to authenticated using (bucket_id = 'product-photos' and (select private.is_staff()))
  with check (bucket_id = 'product-photos' and (select private.is_staff()));

drop policy if exists "product_photos_staff_delete" on storage.objects;
create policy "product_photos_staff_delete" on storage.objects
  for delete to authenticated using (bucket_id = 'product-photos' and (select private.is_staff()));
