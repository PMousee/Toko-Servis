-- ============================================================================
-- Toko-Servis (NexService) — Clean Seed Data (Master Data + Default Accounts)
-- Produk/Stok, Penjualan, dan Tiket Servis dimulai kosong (0 data dummy).
-- ============================================================================

-- 1. Master Technicians
insert into public.technicians (name, phone, specialty, is_active) values
  ('Lendra', '081200001001', 'Laptop & Gaming', true),
  ('Dearly', '081200001002', 'Laptop & Cleaning', true),
  ('Gani', '081200001003', 'HP & Apple', true),
  ('Ferdi', '081200001004', 'HP & Motherboard', true),
  ('Raka', '081200001005', 'Apple & Baterai', true)
on conflict (name) do nothing;

-- 2. Master Service Catalog Prices (for Beranda & BookingService)
insert into public.service_catalog_prices (device_type, issue_key, label, starting_price, sort_order) values
  ('HP', 'layar', 'Layar Pecah', 450000, 1),
  ('HP', 'baterai', 'Baterai Drop', 250000, 2),
  ('HP', 'port', 'Port Charger Rusak', 200000, 3),
  ('HP', 'software', 'Lemot / Error Software', 200000, 4),
  ('HP', 'mati', 'Mati Total', 0, 5),
  ('Laptop', 'layar', 'Layar Pecah', 900000, 1),
  ('Laptop', 'baterai', 'Baterai Drop', 450000, 2),
  ('Laptop', 'keyboard', 'Keyboard Rusak', 350000, 3),
  ('Laptop', 'panas', 'Panas & Kipas Berisik', 200000, 4),
  ('Laptop', 'software', 'Lemot / Install Ulang', 100000, 5),
  ('Laptop', 'mati', 'Mati Total', 0, 6)
on conflict (device_type, issue_key) do nothing;

-- 3. Default Accounts (Admin: admin@nexservice.id / admin123, Pelanggan: dimas@nexservice.id / pelanggan123)
do $$
declare
  v_admin_id uuid := '11111111-1111-4111-8111-111111111111';
  v_cust_id uuid := '22222222-2222-4222-8222-222222222222';
begin
  if not exists (select 1 from auth.users where email = 'admin@nexservice.id') then
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, confirmation_token, recovery_token,
      email_change_token_new, email_change,
      raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at, is_sso_user, is_anonymous
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_admin_id, 'authenticated', 'authenticated',
      'admin@nexservice.id',
      extensions.crypt('admin123', extensions.gen_salt('bf')),
      now(), '', '', '', '',
      '{"provider":"email","providers":["email"],"role":"admin"}'::jsonb,
      '{"full_name":"Admin NexService","phone":"081200000000"}'::jsonb,
      now(), now(), false, false
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), v_admin_id, v_admin_id::text,
      jsonb_build_object('sub', v_admin_id::text, 'email', 'admin@nexservice.id', 'email_verified', true, 'phone_verified', false),
      'email', now(), now(), now()
    );
  end if;

  if not exists (select 1 from auth.users where email = 'dimas@nexservice.id') then
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, confirmation_token, recovery_token,
      email_change_token_new, email_change,
      raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at, is_sso_user, is_anonymous
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_cust_id, 'authenticated', 'authenticated',
      'dimas@nexservice.id',
      extensions.crypt('pelanggan123', extensions.gen_salt('bf')),
      now(), '', '', '', '',
      '{"provider":"email","providers":["email"],"role":"pelanggan"}'::jsonb,
      '{"full_name":"Dimas Pratama","phone":"081234567890"}'::jsonb,
      now(), now(), false, false
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), v_cust_id, v_cust_id::text,
      jsonb_build_object('sub', v_cust_id::text, 'email', 'dimas@nexservice.id', 'email_verified', true, 'phone_verified', false),
      'email', now(), now(), now()
    );
  end if;
end $$;
