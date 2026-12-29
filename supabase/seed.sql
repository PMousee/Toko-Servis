-- ============================================================================
-- Toko-Servis (NexService) — Initial Seed Data (Idempotent)
-- ============================================================================

-- 1. Technicians
insert into public.technicians (name, phone, specialty, is_active) values
  ('Lendra', '081200001001', 'Laptop & Gaming', true),
  ('Dearly', '081200001002', 'Laptop & Cleaning', true),
  ('Gani', '081200001003', 'HP & Apple', true),
  ('Ferdi', '081200001004', 'HP & Motherboard', true),
  ('Raka', '081200001005', 'Apple & Baterai', true)
on conflict (name) do nothing;

-- 2. Service Catalog Prices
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

-- 3. Products (Unified Storefront + Admin Stock + Kasir)
insert into public.products (
  slug, category, name, spec, description, condition, price, cost_price, stock,
  warranty_label, warranty_months, variants, specs_detail, rating, sold_count, show_in_storefront
) values
  (
    'iphone-13-new', 'HP', 'Apple iPhone 13 | 128GB 256GB', 'Chip A15 Bionic, Layar OLED 6.1"',
    'Apple iPhone 13 dengan chip A15 Bionic super cepat, layar Super Retina XDR OLED 6.1 inci yang tajam, dan kamera ganda 12MP untuk hasil foto jernih di berbagai kondisi cahaya.',
    'Baru', 8399000, 6800000, 4, 'Garansi Resmi 12 Bulan', 12,
    '["128GB", "256GB"]'::jsonb,
    '[["Layar","6.1\" Super Retina XDR OLED"],["Chipset","Apple A15 Bionic"],["Kamera","Dual 12MP (Wide + Ultra Wide)"],["Kondisi","Baru, segel / fullset original"],["Garansi","12 Bulan NexService / Resmi"]]'::jsonb,
    4.8, 780, true
  ),
  (
    'lenovo-loq-15', 'Laptop', 'LENOVO LOQ 15IRX11 | Luna Gray', 'Core i7, RTX 4060, RAM 16GB',
    'Laptop gaming & produktivitas bertenaga dengan prosesor Intel Core i7 dan GPU NVIDIA RTX 4060. Cocok untuk gaming berat, editing video, dan rendering 3D.',
    'Baru', 16799000, 14200000, 7, 'Garansi Resmi 24 Bulan', 24,
    '["16GB / 512GB", "16GB / 1TB"]'::jsonb,
    '[["Prosesor","Intel Core i7"],["Grafis","NVIDIA GeForce RTX 4060"],["RAM","16GB DDR5"],["Warna","Luna Gray"],["Garansi","24 Bulan Resmi Lenovo"]]'::jsonb,
    4.9, 320, true
  ),
  (
    'asus-tuf-a15', 'Laptop', 'ASUS TUF Gaming A15 FA506', 'Ryzen 7, RTX 3050, Garansi 3 Bln',
    'ASUS TUF Gaming A15 second mulus siap pakai, sudah melewati pengecekan teknisi NexService. Performa kencang dengan Ryzen 7 dan RTX 3050.',
    'Second', 9399000, 7500000, 2, 'Garansi Toko 3 Bulan', 3,
    '["8GB / 512GB", "16GB / 512GB"]'::jsonb,
    '[["Prosesor","AMD Ryzen 7"],["Grafis","NVIDIA GeForce RTX 3050"],["Kondisi","Second mulus, sudah QC teknisi"],["Kelengkapan","Unit + charger original"],["Garansi","3 Bulan Toko NexService"]]'::jsonb,
    4.8, 190, true
  ),
  (
    'iphone-15-new', 'HP', 'Apple iPhone 15 | 128GB 256GB', 'USB-C, Dynamic Island, 48MP',
    'Apple iPhone 15 hadir dengan port USB-C, fitur Dynamic Island, dan kamera utama 48MP yang detail. Pilihan ideal untuk upgrade harian maupun konten.',
    'Baru', 12399000, 10200000, 9, 'Garansi Resmi 12 Bulan', 12,
    '["128GB", "256GB"]'::jsonb,
    '[["Layar","6.1\" Super Retina XDR OLED"],["Fitur Utama","Dynamic Island, USB-C"],["Kamera","48MP Main + 12MP Ultra Wide"],["Kondisi","Baru, fullset original"],["Garansi","12 Bulan NexService / Resmi"]]'::jsonb,
    4.9, 540, true
  ),
  (
    'iphone-13-128gb-second', 'HP', 'Iphone 13 128GB', 'Second, Baterai 80%',
    'Unit iPhone 13 128GB second lulus QC teknisi NexService, baterai health 80%, Face ID normal.',
    'Second', 7000000, 5600000, 2, 'Garansi Toko 3 Bulan', 3,
    '["128GB"]'::jsonb,
    '[["Kondisi","Second, Baterai 80%"],["Garansi","3 Bulan Toko NexService"]]'::jsonb,
    4.7, 94, true
  ),
  (
    'samsung-galaxy-a55', 'HP', 'Samsung Galaxy A55', 'Baru, 8/256',
    'Samsung Galaxy A55 5G baru bergaransi resmi dengan layar Super AMOLED 120Hz dan bodi metal premium.',
    'Baru', 5000000, 4150000, 8, 'Garansi Resmi 12 Bulan', 12,
    '["8/256GB"]'::jsonb,
    '[["RAM/Storage","8GB / 256GB"],["Kondisi","Baru, Garansi Resmi"]]'::jsonb,
    4.8, 210, true
  ),
  (
    'asus-vivobook-14', 'Laptop', 'Asus VivoBook 14', 'Second, i5-12, 16/512',
    'Laptop ringan Asus VivoBook 14 dengan Intel Core i5 Gen 12, cocok untuk kuliah dan kerja harian.',
    'Second', 9589000, 7600000, 3, 'Garansi Toko 3 Bulan', 3,
    '["16GB / 512GB"]'::jsonb,
    '[["Prosesor","Intel Core i5-1235U"],["RAM/Storage","16GB / 512GB SSD"]]'::jsonb,
    4.8, 65, true
  ),
  (
    'lenovo-ideapad-slim-3', 'Laptop', 'Lenovo IdeaPad Slim 3', 'Baru, i3-12, 8/256 GB',
    'Lenovo IdeaPad Slim 3 baru dengan performa hemat daya dan layar Full HD anti-glare.',
    'Baru', 7299000, 5900000, 5, 'Garansi Resmi 24 Bulan', 24,
    '["8GB / 256GB", "8GB / 512GB"]'::jsonb,
    '[["Prosesor","Intel Core i3-1215U"],["RAM/Storage","8GB / 256GB SSD"]]'::jsonb,
    4.7, 130, true
  ),
  (
    'acer-aspire-5', 'Laptop', 'Acer Aspire 5', 'Second, i5-12, 16/512',
    'Acer Aspire 5 second mulus dengan RAM 16GB siap multitasking.',
    'Second', 7000000, 5500000, 0, 'Garansi Toko 3 Bulan', 3,
    '["16GB / 512GB"]'::jsonb,
    '[["Prosesor","Intel Core i5 Gen 12"],["Kondisi","Second Mulus"]]'::jsonb,
    4.7, 48, false
  ),
  (
    'lenovo-legion-5', 'Laptop', 'Lenovo Legion 5', 'Baru, i7-350, RTX 5070, 32/1TB',
    'Laptop gaming flagship Lenovo Legion 5 performa maksimal dengan sistem pendingin Coldfront.',
    'Baru', 17500000, 14800000, 5, 'Garansi Resmi 24 Bulan', 24,
    '["32GB / 1TB"]'::jsonb,
    '[["GPU","NVIDIA GeForce RTX 5070"],["RAM/Storage","32GB / 1TB NVMe"]]'::jsonb,
    4.9, 82, true
  ),
  (
    'charger-20w', 'Aksesoris', 'Charger 20W', 'Original, Lightning',
    'Adaptor fast charging 20W original dengan proteksi panas berlebih.',
    'Baru', 100000, 65000, 9, 'Garansi Toko 1 Bulan', 1,
    '["USB-C 20W"]'::jsonb, '[]'::jsonb, 4.9, 410, false
  ),
  (
    'tempered-glass', 'Aksesoris', 'Tempered Glass', 'Universal, 6,7 inch',
    'Pelindung layar anti gores 9H bening dengan lapisan oleophobic.',
    'Baru', 40000, 15000, 15, 'Garansi Pasang', 0,
    '["6.1 inch", "6.7 inch"]'::jsonb, '[]'::jsonb, 4.8, 620, false
  ),
  (
    'lcd-iphone-13', 'Sparepart', 'LCD Iphone 13', 'OEM, Garansi 1 Bulan',
    'Layar pengganti OEM kualitas tinggi untuk iPhone 13 dengan akurasi warna dan True Tone support.',
    'Baru', 700000, 480000, 0, 'Garansi 1 Bulan', 1,
    '["OEM"]'::jsonb, '[]'::jsonb, 4.8, 75, false
  ),
  (
    'baterai-samsung-seri-a', 'Sparepart', 'Baterai Samsung Seri A', 'Original',
    'Baterai pengganti original untuk seri Samsung Galaxy A.',
    'Baru', 300000, 185000, 7, 'Garansi 1 Bulan', 1,
    '["Original"]'::jsonb, '[]'::jsonb, 4.8, 112, false
  ),
  (
    'teamgroup-ssd-256gb', 'Sparepart', 'TeamGroup SSD 256GB', 'Baru',
    'SSD SATA 2.5 inci 256GB untuk upgrade kecepatan laptop.',
    'Baru', 800000, 580000, 3, 'Garansi Resmi 36 Bulan', 36,
    '["256GB"]'::jsonb, '[]'::jsonb, 4.9, 90, false
  ),
  (
    'kingstone-fury-ram-16gb-ddr5', 'Sparepart', 'KingStone Fury Ram 16GB DDR5', 'Baru',
    'Modul memori Kingston Fury DDR5 16GB untuk peningkatan performa multitasking & gaming.',
    'Baru', 4350000, 3400000, 20, 'Garansi Resmi Lifetime', 36,
    '["16GB DDR5"]'::jsonb, '[]'::jsonb, 4.9, 55, false
  ),
  (
    'adata-nvme-512gb', 'Sparepart', 'Adata NVME 512GB', 'Baru',
    'SSD M.2 NVMe PCIe Gen3x4 512GB kencang dan hemat daya.',
    'Baru', 1000000, 740000, 8, 'Garansi Resmi 36 Bulan', 36,
    '["512GB"]'::jsonb, '[]'::jsonb, 4.8, 140, false
  ),
  (
    'ssd-rx7-512gb', 'Sparepart', 'SSD RX-7 512GB', 'Baru',
    'SSD SATA 512GB ekonomis untuk upgrade penyimpanan laptop/PC.',
    'Baru', 750000, 520000, 8, 'Garansi 12 Bulan', 12,
    '["512GB"]'::jsonb, '[]'::jsonb, 4.7, 105, false
  )
on conflict (slug) do nothing;

-- 4. Service Tickets & Historical Sales
do $$
declare
  v_t_id bigint;
  v_tech_gani bigint;
  v_tech_raka bigint;
  v_tech_dearly bigint;
  v_tech_lendra bigint;
  v_tech_ferdi bigint;
  v_sale_id bigint;
  v_prod public.products%rowtype;
  v_admin_id uuid := '11111111-1111-4111-8111-111111111111';
  v_cust_id uuid := '22222222-2222-4222-8222-222222222222';
begin
  select id into v_tech_gani from public.technicians where name = 'Gani';
  select id into v_tech_raka from public.technicians where name = 'Raka';
  select id into v_tech_dearly from public.technicians where name = 'Dearly';
  select id into v_tech_lendra from public.technicians where name = 'Lendra';
  select id into v_tech_ferdi from public.technicians where name = 'Ferdi';

  if not exists (select 1 from public.service_tickets where code = 'SRV-2048') then
    insert into public.service_tickets (
      code, customer_name, customer_phone, device_type, unit_name, complaint,
      technician_id, technician_name, diagnosis_work, part_type, estimated_cost, final_cost,
      status, photo_note, created_at
    ) values (
      'SRV-2048', 'Dimas Pratama', '081234567890', 'HP', 'iPhone 13 (128GB)', 'Baterai Drop',
      v_tech_raka, 'Raka', 'Ganti Baterai Original iPhone 13 + Pembersihan & Seal Waterproof', 'Sparepart Original',
      450000, 450000, 'menunggu_persetujuan',
      'Catatan penerimaan: Layar depan utuh tanpa retak, baterai health 74%, tombol volume & port charger berfungsi normal.',
      now() - interval '1 day'
    ) returning id into v_t_id;
    insert into public.service_ticket_items (ticket_id, label, amount) values
      (v_t_id, 'Ganti Baterai Original iPhone 13', 420000),
      (v_t_id, 'Pembersihan & Seal Waterproof', 30000);
    insert into public.service_status_logs (ticket_id, status, note, created_at) values
      (v_t_id, 'diterima', 'Tanda terima & foto kondisi unit dibuat', now() - interval '1 day'),
      (v_t_id, 'dicek_teknisi', 'Diagnosa selesai oleh Teknisi Raka', now() - interval '22 hours'),
      (v_t_id, 'menunggu_persetujuan', 'Menunggu konfirmasi biaya final Rp 450.000', now() - interval '21 hours');
  end if;

  if not exists (select 1 from public.service_tickets where code = 'SRV-1892') then
    insert into public.service_tickets (
      code, customer_name, customer_phone, device_type, unit_name, complaint,
      technician_id, technician_name, diagnosis_work, part_type, estimated_cost, final_cost,
      status, photo_note, completed_at, created_at
    ) values (
      'SRV-1892', 'Siti Rahma', '081298765432', 'Laptop', 'ASUS TUF Gaming A15', 'Panas & Kipas Berisik',
      v_tech_dearly, 'Dearly', 'Cleaning & Ganti Thermal Paste + Pengecekan Kipas & Port', 'Sparepart Original',
      250000, 250000, 'siap_diambil',
      'Catatan penerimaan: Bodi mulus, layar normal, suhu cepat panas saat bermain game.',
      now() - interval '3 hours', now() - interval '2 days'
    ) returning id into v_t_id;
    insert into public.service_ticket_items (ticket_id, label, amount) values
      (v_t_id, 'Cleaning & Ganti Thermal Paste', 200000),
      (v_t_id, 'Pengecekan Kipas & Port', 50000);
    insert into public.service_status_logs (ticket_id, status, note, created_at) values
      (v_t_id, 'diterima', 'Tanda terima & foto kondisi unit dibuat', now() - interval '2 days'),
      (v_t_id, 'dicek_teknisi', 'Diagnosa selesai oleh Teknisi Dearly', now() - interval '46 hours'),
      (v_t_id, 'menunggu_persetujuan', 'Biaya final Rp 250.000 dikirim ke pelanggan', now() - interval '45 hours'),
      (v_t_id, 'dikerjakan', 'Pelanggan menyetujui biaya, unit sedang dikerjakan', now() - interval '40 hours'),
      (v_t_id, 'siap_diambil', 'Unit selesai & siap diambil di Jl. Braga No.50', now() - interval '3 hours');
  end if;

  if not exists (select 1 from public.service_tickets where code = 'SRV-2034') then
    insert into public.service_tickets (
      code, customer_name, customer_phone, device_type, unit_name, complaint,
      technician_id, technician_name, diagnosis_work, part_type, estimated_cost, final_cost,
      status, photo_note, created_at
    ) values (
      'SRV-2034', 'Ferdi', '082239378276', 'HP', 'iPhone 15 Pro', 'Layar Pecah, Baterai Drop',
      v_tech_gani, 'Gani', 'LCD rusak, kabel flex robek, perlu diganti', 'Sparepart OEM',
      500000, 500000, 'menunggu_persetujuan',
      'Catatan penerimaan: Kaca layar retak di sudut kanan atas.', now() - interval '1 day'
    ) returning id into v_t_id;
    insert into public.service_ticket_items (ticket_id, label, amount) values (v_t_id, 'Ganti LCD & Kabel Flex', 500000);
    insert into public.service_status_logs (ticket_id, status, note, created_at) values
      (v_t_id, 'diterima', 'Unit diterima di toko', now() - interval '1 day'),
      (v_t_id, 'dicek_teknisi', 'Dicek oleh Teknisi Gani', now() - interval '18 hours'),
      (v_t_id, 'menunggu_persetujuan', 'Menunggu persetujuan biaya Rp 500.000', now() - interval '17 hours');
  end if;

  if not exists (select 1 from public.service_tickets where code = 'SRV-2035') then
    insert into public.service_tickets (
      code, customer_name, customer_phone, device_type, unit_name, complaint,
      technician_id, technician_name, diagnosis_work, part_type, estimated_cost, final_cost,
      status, created_at
    ) values (
      'SRV-2035', 'Dearly', '081322223333', 'Laptop', 'Lenovo Legion 5', 'Keyboard Rusak',
      v_tech_lendra, 'Lendra', 'Penggantian modul keyboard backlit original', 'Sparepart Original',
      800000, 800000, 'menunggu_persetujuan', now() - interval '3 hours'
    ) returning id into v_t_id;
    insert into public.service_status_logs (ticket_id, status, note, created_at) values
      (v_t_id, 'diterima', 'Unit diterima di toko', now() - interval '5 hours'),
      (v_t_id, 'dicek_teknisi', 'Dicek oleh Teknisi Lendra', now() - interval '4 hours'),
      (v_t_id, 'menunggu_persetujuan', 'Menunggu persetujuan biaya Rp 800.000', now() - interval '3 hours');
  end if;

  if not exists (select 1 from public.service_tickets where code = 'SRV-2038') then
    insert into public.service_tickets (
      code, customer_name, customer_phone, device_type, unit_name, complaint,
      technician_id, technician_name, diagnosis_work, part_type, estimated_cost, final_cost,
      status, completed_at, created_at
    ) values (
      'SRV-2038', 'Agus', '081344445555', 'Laptop', 'MacBook Air M3', 'Baterai Drop',
      v_tech_ferdi, 'Ferdi', 'Penggantian baterai MacBook Air & kalibrasi', 'Sparepart Original',
      700000, 700000, 'siap_diambil', now() - interval '2 hours', now() - interval '2 days'
    ) returning id into v_t_id;
    insert into public.service_status_logs (ticket_id, status, note, created_at) values
      (v_t_id, 'diterima', 'Unit diterima di toko', now() - interval '2 days'),
      (v_t_id, 'dicek_teknisi', 'Dicek oleh Teknisi Ferdi', now() - interval '40 hours'),
      (v_t_id, 'menunggu_persetujuan', 'Menunggu persetujuan biaya Rp 700.000', now() - interval '36 hours'),
      (v_t_id, 'dikerjakan', 'Sedang dalam pengerjaan', now() - interval '20 hours'),
      (v_t_id, 'siap_diambil', 'Unit selesai dan siap diambil', now() - interval '2 hours');
  end if;

  if not exists (select 1 from public.service_tickets where code = 'SRV-2041') then
    insert into public.service_tickets (code, customer_name, customer_phone, device_type, unit_name, complaint, status, created_at)
    values ('SRV-2041', 'Budi Santoso', '081355556666', 'HP', 'Samsung Galaxy S24', 'Layar Pecah', 'diterima', now() - interval '2 hours')
    returning id into v_t_id;
    insert into public.service_status_logs (ticket_id, status, note, created_at) values (v_t_id, 'diterima', 'Unit diterima di toko', now() - interval '2 hours');
  end if;

  if not exists (select 1 from public.service_tickets where code = 'SRV-2042') then
    insert into public.service_tickets (code, customer_name, customer_phone, device_type, unit_name, complaint, technician_id, technician_name, status, created_at)
    values ('SRV-2042', 'Kenan', '081366667777', 'Laptop', 'Asus ROG G14', 'Cleaning & Thermal Paste', v_tech_dearly, 'Dearly', 'dicek_teknisi', now() - interval '5 hours')
    returning id into v_t_id;
    insert into public.service_status_logs (ticket_id, status, note, created_at) values
      (v_t_id, 'diterima', 'Unit diterima di toko', now() - interval '5 hours'),
      (v_t_id, 'dicek_teknisi', 'Ditangani oleh Teknisi Dearly', now() - interval '3 hours');
  end if;

  if not exists (select 1 from public.service_tickets where code = 'SRV-2043') then
    insert into public.service_tickets (
      code, customer_name, customer_phone, device_type, unit_name, complaint,
      technician_id, technician_name, diagnosis_work, part_type, estimated_cost, final_cost, status, created_at
    ) values (
      'SRV-2043', 'Ahmad Fauzi', '081377778888', 'HP', 'Xiaomi 14', 'Ganti Layar',
      v_tech_gani, 'Gani', 'Penggantian panel AMOLED original', 'Sparepart Original', 1000000, 1000000, 'dikerjakan', now() - interval '1 day'
    ) returning id into v_t_id;
    insert into public.service_status_logs (ticket_id, status, note, created_at) values
      (v_t_id, 'diterima', 'Unit diterima di toko', now() - interval '1 day'),
      (v_t_id, 'dicek_teknisi', 'Dicek oleh Teknisi Gani', now() - interval '20 hours'),
      (v_t_id, 'menunggu_persetujuan', 'Estimasi Rp 1.000.000', now() - interval '18 hours'),
      (v_t_id, 'dikerjakan', 'Biaya disetujui, sedang pengerjaan', now() - interval '10 hours');
  end if;

  if not exists (select 1 from public.service_tickets where code = 'SRV-2030') then
    insert into public.service_tickets (
      code, customer_name, customer_phone, device_type, unit_name, complaint,
      technician_id, technician_name, diagnosis_work, part_type, estimated_cost, final_cost,
      status, completed_at, handed_over_at, warranty_until, created_at
    ) values (
      'SRV-2030', 'Nadia Kusuma', '081388889999', 'Laptop', 'MacBook Pro M2', 'Ganti LCD & Cleaning',
      v_tech_lendra, 'Lendra', 'Penggantian layar Retina & pembersihan internal', 'Sparepart Original',
      2000000, 2000000, 'diambil', now() - interval '4 hours', now() - interval '1 hour', now() + interval '30 days', now() - interval '3 days'
    ) returning id into v_t_id;
    insert into public.service_payments (ticket_id, amount, payment_method, paid_at)
    values (v_t_id, 2000000, 'Transfer', now() - interval '1 hour') on conflict (ticket_id) do nothing;
    insert into public.service_status_logs (ticket_id, status, note, created_at) values
      (v_t_id, 'diterima', 'Unit diterima di toko', now() - interval '3 days'),
      (v_t_id, 'diambil', 'Unit diserahkan & pembayaran Rp 2.000.000 diterima', now() - interval '1 hour');
  end if;

  -- Historical sales (last 7 days)
  if not exists (select 1 from public.sales where invoice_code = 'INV-0901') then
    select * into v_prod from public.products where slug = 'lenovo-ideapad-slim-3';
    insert into public.sales (invoice_code, customer_name, channel, payment_method, payment_status, total_amount, amount_received, change_amount, created_at)
    values ('INV-0901', 'Rizky Pratama', 'kasir', 'Transfer', 'paid', v_prod.price, v_prod.price, 0, now() - interval '2 hours') returning id into v_sale_id;
    insert into public.sale_items (sale_id, product_id, product_name, product_category, product_spec, qty, unit_price, unit_cost, subtotal, created_at)
    values (v_sale_id, v_prod.id, v_prod.name, v_prod.category, v_prod.spec, 1, v_prod.price, v_prod.cost_price, v_prod.price, now() - interval '2 hours');
  end if;

  if not exists (select 1 from public.sales where invoice_code = 'INV-0902') then
    select * into v_prod from public.products where slug = 'charger-20w';
    insert into public.sales (invoice_code, customer_name, channel, payment_method, payment_status, total_amount, amount_received, change_amount, created_at)
    values ('INV-0902', 'Pelanggan Walk-in', 'kasir', 'Tunai', 'paid', v_prod.price * 2, v_prod.price * 2, 0, now() - interval '1 hour') returning id into v_sale_id;
    insert into public.sale_items (sale_id, product_id, product_name, product_category, product_spec, qty, unit_price, unit_cost, subtotal, created_at)
    values (v_sale_id, v_prod.id, v_prod.name, v_prod.category, v_prod.spec, 2, v_prod.price, v_prod.cost_price, v_prod.price * 2, now() - interval '1 hour');
  end if;

  if not exists (select 1 from public.sales where invoice_code = 'INV-0903') then
    select * into v_prod from public.products where slug = 'asus-vivobook-14';
    insert into public.sales (invoice_code, customer_name, channel, payment_method, payment_status, total_amount, amount_received, change_amount, created_at)
    values ('INV-0903', 'Andi Wijaya', 'kasir', 'Cicilan', 'paid', v_prod.price, v_prod.price, 0, now() - interval '1 day') returning id into v_sale_id;
    insert into public.sale_items (sale_id, product_id, product_name, product_category, product_spec, qty, unit_price, unit_cost, subtotal, created_at)
    values (v_sale_id, v_prod.id, v_prod.name, v_prod.category, v_prod.spec, 1, v_prod.price, v_prod.cost_price, v_prod.price, now() - interval '1 day');
  end if;

  if not exists (select 1 from public.sales where invoice_code = 'INV-0904') then
    select * into v_prod from public.products where slug = 'iphone-13-128gb-second';
    insert into public.sales (invoice_code, customer_name, channel, payment_method, payment_status, total_amount, amount_received, change_amount, created_at)
    values ('INV-0904', 'Dina Permata', 'kasir', 'QRIS', 'paid', v_prod.price * 2, v_prod.price * 2, 0, now() - interval '2 days') returning id into v_sale_id;
    insert into public.sale_items (sale_id, product_id, product_name, product_category, product_spec, qty, unit_price, unit_cost, subtotal, created_at)
    values (v_sale_id, v_prod.id, v_prod.name, v_prod.category, v_prod.spec, 2, v_prod.price, v_prod.cost_price, v_prod.price * 2, now() - interval '2 days');
  end if;

  if not exists (select 1 from public.sales where invoice_code = 'INV-0905') then
    select * into v_prod from public.products where slug = 'tempered-glass';
    insert into public.sales (invoice_code, customer_name, channel, payment_method, payment_status, total_amount, amount_received, change_amount, created_at)
    values ('INV-0905', 'Pelanggan Walk-in', 'kasir', 'Tunai', 'paid', v_prod.price * 5, v_prod.price * 5, 0, now() - interval '3 days') returning id into v_sale_id;
    insert into public.sale_items (sale_id, product_id, product_name, product_category, product_spec, qty, unit_price, unit_cost, subtotal, created_at)
    values (v_sale_id, v_prod.id, v_prod.name, v_prod.category, v_prod.spec, 5, v_prod.price, v_prod.cost_price, v_prod.price * 5, now() - interval '3 days');
  end if;

  if not exists (select 1 from public.sales where invoice_code = 'INV-0906') then
    select * into v_prod from public.products where slug = 'lenovo-legion-5';
    insert into public.sales (invoice_code, customer_name, channel, payment_method, payment_status, total_amount, amount_received, change_amount, created_at)
    values ('INV-0906', 'Bagas Saputra', 'kasir', 'Transfer', 'paid', v_prod.price, v_prod.price, 0, now() - interval '4 days') returning id into v_sale_id;
    insert into public.sale_items (sale_id, product_id, product_name, product_category, product_spec, qty, unit_price, unit_cost, subtotal, created_at)
    values (v_sale_id, v_prod.id, v_prod.name, v_prod.category, v_prod.spec, 1, v_prod.price, v_prod.cost_price, v_prod.price, now() - interval '4 days');
  end if;

  if not exists (select 1 from public.sales where invoice_code = 'INV-0907') then
    select * into v_prod from public.products where slug = 'samsung-galaxy-a55';
    insert into public.sales (invoice_code, customer_name, channel, payment_method, payment_status, total_amount, amount_received, change_amount, created_at)
    values ('INV-0907', 'Putri Amelia', 'kasir', 'QRIS', 'paid', v_prod.price, v_prod.price, 0, now() - interval '5 days') returning id into v_sale_id;
    insert into public.sale_items (sale_id, product_id, product_name, product_category, product_spec, qty, unit_price, unit_cost, subtotal, created_at)
    values (v_sale_id, v_prod.id, v_prod.name, v_prod.category, v_prod.spec, 1, v_prod.price, v_prod.cost_price, v_prod.price, now() - interval '5 days');
  end if;

  if not exists (select 1 from public.sales where invoice_code = 'INV-0908') then
    select * into v_prod from public.products where slug = 'kingstone-fury-ram-16gb-ddr5';
    insert into public.sales (invoice_code, customer_name, channel, payment_method, payment_status, total_amount, amount_received, change_amount, created_at)
    values ('INV-0908', 'Kevin Gunawan', 'kasir', 'Tunai', 'paid', v_prod.price * 2, v_prod.price * 2, 0, now() - interval '6 days') returning id into v_sale_id;
    insert into public.sale_items (sale_id, product_id, product_name, product_category, product_spec, qty, unit_price, unit_cost, subtotal, created_at)
    values (v_sale_id, v_prod.id, v_prod.name, v_prod.category, v_prod.spec, 2, v_prod.price, v_prod.cost_price, v_prod.price * 2, now() - interval '6 days');
  end if;

  -- 5. Demo Auth Accounts (Admin: admin@nexservice.id / admin123, Pelanggan: dimas@nexservice.id / pelanggan123)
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

  select id into v_cust_id from auth.users where email = 'dimas@nexservice.id';
  update public.service_tickets set customer_id = v_cust_id where code = 'SRV-2048';

  if not exists (select 1 from public.sales where invoice_code = 'INV-0941') then
    select * into v_prod from public.products where slug = 'asus-tuf-a15';
    insert into public.sales (
      invoice_code, customer_id, customer_name, customer_phone, channel, delivery_method,
      payment_method, payment_status, total_amount, amount_received, change_amount, warranty_until, created_at
    ) values (
      'INV-0941', v_cust_id, 'Dimas Pratama', '081234567890', 'online', 'Ambil di Toko',
      'Transfer', 'paid', v_prod.price, v_prod.price, 0, now() + interval '75 days', now() - interval '14 days'
    ) returning id into v_sale_id;
    insert into public.sale_items (
      sale_id, product_id, product_name, product_category, product_spec, variant, qty, unit_price, unit_cost, subtotal, created_at
    ) values (
      v_sale_id, v_prod.id, v_prod.name, v_prod.category, v_prod.spec, '16GB / 512GB',
      1, v_prod.price, v_prod.cost_price, v_prod.price, now() - interval '14 days'
    );
  end if;
end $$;
