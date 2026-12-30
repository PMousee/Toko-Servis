# BACKEND_SETUP — Toko Servis (NexService)

Dokumentasi lengkap arsitektur backend, setup database Supabase, autentikasi & sesi persisten, daftar endpoint API, dan panduan menjalankan aplikasi secara lokal.

---

## 1. Arsitektur & Tech Stack (Free-Tier / Zero-Cost)

- **Framework**: Next.js `16.5.3` (App Router + Route Handlers + `proxy.js`)
- **Database**: Supabase PostgreSQL 17 (Free Tier) + Row Level Security (RLS)
- **Autentikasi**: Supabase Auth (`@supabase/ssr` + `@supabase/supabase-js`) dengan **Auth Gate ketat** dan **Persistent Auto-Login** (HTTP-only cookie 30 hari + auto-refresh JWT otomatis via `proxy.js`)
- **Storage**: Supabase Storage bucket `service-photos` (foto kondisi awal perangkat servis, maks. 5 MB, JPG/PNG/WEBP)
- **Validasi Input**: Zod (`zod`) di seluruh endpoint API
- **Deployment Target**: Vercel (Hobby Free) + Supabase (Free Tier)

---

## 2. Akun Staff & Demo Default

Aplikasi menyediakan 5 peran (RBAC) dengan akun siap pakai berikut:

| Peran | Role DB | Email | Kata Sandi | Hak Akses |
| --- | --- | --- | --- | --- |
| **Super Admin (Developer Web)** | `super_admin` | `superadmin@nexservice.id` | `superadmin123` | Akses penuh: DashBoard, Kasir, Service, Stock (termasuk hapus), Laporan, Data Pelanggan, pengelolaan peran |
| **Admin** | `admin` | `admin@nexservice.id` | `admin123` | Akses penuh operasional toko: DashBoard, Kasir, Service, Stock, Laporan, Data Pelanggan |
| **Kasir** | `kasir` | `kasir@nexservice.id` | `kasir123` | Hanya **DashBoard**, **Kasir** (produk & pembayaran servis siap diambil), dan **Stock** (tambah/edit/restock) |
| **Teknisi** | `teknisi` | `teknisi@nexservice.id` | `teknisi123` | Hanya **DashBoard** dan **Service** (terima servis, diagnosa, update progres sampai siap diambil) |
| **Pelanggan** | `pelanggan` | `dimas@nexservice.id` | `pelanggan123` | Portal Pelanggan: Beranda, Katalog & Pembelian Produk, Booking Servis Online, Lacak & Persetujuan Biaya Servis, Akun & Riwayat |

> Pelanggan baru juga dapat mendaftar sendiri melalui menu **Daftar** di halaman Login, lalu langsung **Masuk** menggunakan akun yang baru dibuat.

---

## 3. Cara Setup Database di Supabase

Jika Anda ingin menyambungkan ke proyek Supabase baru:

1. Buat proyek baru di [Supabase Dashboard](https://supabase.com/dashboard) (pilih region terdekat, mis. `ap-southeast-1` / Singapore).
2. Buka **SQL Editor** di Supabase Dashboard.
3. Jalankan seluruh isi file [`supabase/schema.sql`](./supabase/schema.sql) untuk membuat:
   - Enum tipe data (`user_role`, `product_category`, `product_condition`, `payment_method`, `payment_status`, `sale_channel`, `stock_movement_type`, `service_status`, `device_type`)
   - 11 tabel relasional (`profiles`, `technicians`, `products`, `stock_movements`, `service_catalog_prices`, `service_tickets`, `service_ticket_items`, `service_status_logs`, `service_payments`, `sales`, `sale_items`)
   - Trigger `updated_at`, proteksi anti-eskalasi role (`protect_profile_role`), dan sinkronisasi `auth.users` → `profiles`
   - Kebijakan Row Level Security (RLS) di seluruh tabel `public`
   - RPC atomik (`process_pos_sale`, `create_online_order`, `create_service_ticket`, `handover_service_ticket`, `restock_product`, `lookup_service_ticket`, `respond_service_approval`, `register_customer`, `get_public_queue_count`)
   - Storage bucket `service-photos` beserta kebijakan aksesnya
4. Jalankan seluruh isi file [`supabase/seed.sql`](./supabase/seed.sql) untuk mengisi data master teknisi, daftar estimasi harga layanan servis, dan 2 akun demo (produk/stok dan transaksi dimulai kosong agar langsung siap digunakan dari nol).

---

## 4. Konfigurasi Environment Variables

Salin file `.env.example` menjadi `.env.local`:

```bash
cp .env.example .env.local
```

Isi variabel berikut sesuai proyek Supabase Anda (**Project Settings → API / Connect**):

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_publishable_key
ALLOWED_ORIGINS=http://localhost:3000
NEXT_PUBLIC_STORE_WHATSAPP=6281234567890
```

> **Keamanan:** File `.env.local` sudah terdaftar di `.gitignore` sehingga kredensial tidak pernah ikut ter-commit ke GitHub. Tidak ada `service_role` / secret key yang diekspos ke browser.

---

## 5. Cara Menjalankan Project Secara Lokal

### Prasyarat
- Node.js 20.9+ (disarankan Node.js 22 LTS)
- npm 10+

### Langkah Menjalankan
```bash
# 1. Install dependencies
npm install

# 2. Jalankan mode development
npm run dev
```

Buka `http://localhost:3000` di browser.

### Build Production
```bash
npm run build
npm start
```

---

## 6. Mekanisme Auth Gate & Persistent Session (Auto-Login)

1. **Auth Gate Ketat**:
   - Saat pengunjung belum login membuka aplikasi, `Root.jsx` mengecek sesi aktif ke `GET /api/auth/me` sambil menampilkan splash screen `Memuat akun...`.
   - Jika belum ada sesi valid, aplikasi langsung menampilkan halaman **Login / Register**; seluruh halaman dan endpoint bisnis (`/api/products`, `/api/services`, `/api/sales`, `/api/orders`, `/api/tracking`, `/api/reports`, `/api/customer/summary`, `/api/customers`) menolak akses tanpa sesi (`401 Unauthorized`).
2. **Persistent Auto-Login**:
   - `POST /api/auth/login` menyimpan sesi Supabase Auth dalam **HTTP-only cookie** berdurasi 30 hari (`sameSite: "lax"`, `secure` otomatis aktif di production).
   - `proxy.js` (Next.js 16 Middleware/Proxy) memanggil `supabase.auth.getClaims()` pada setiap request untuk memperbarui access token secara otomatis menggunakan refresh token.
   - Saat tab/browser ditutup dan dibuka kembali, pengguna langsung masuk ke dashboard sesuai perannya tanpa perlu login ulang.
   - Sesi hanya berakhir saat pengguna menekan tombol **Keluar** (`POST /api/auth/logout`).
3. **RBAC (Role-Based Access Control)**:
   - Role disimpan di `public.profiles.role` dan `auth.users.raw_app_meta_data.role`, dilindungi trigger database agar tidak bisa diubah sendiri oleh pelanggan.
   - Endpoint manajemen toko (Kasir, Stok, Update/Handover Servis, Laporan, Daftar Pelanggan) memverifikasi peran `admin`/`teknisi` di server **dan** ditegakkan ulang oleh RLS PostgreSQL.

---

## 7. Daftar Endpoint API

### Autentikasi & Profil
| Method | Endpoint | Akses | Deskripsi |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Publik | Daftar akun pelanggan baru (`name`, `email`, `password`, `phone?`) |
| `POST` | `/api/auth/login` | Publik | Login dengan `email` & `password`, set cookie sesi persisten |
| `POST` | `/api/auth/logout` | Autentikasi | Hapus sesi Supabase & cookie login |
| `GET` | `/api/auth/me` | Publik/Sesi | Cek sesi aktif saat app mount (`{ user }` atau `{ user: null }`) |
| `PATCH` | `/api/auth/me` | Autentikasi | Perbarui profil sendiri (`name`, `phone`, `city`) |

### Produk, Sparepart & Stok
| Method | Endpoint | Akses | Deskripsi |
| --- | --- | --- | --- |
| `GET` | `/api/products` | Autentikasi | Ambil daftar produk (`?storefront=true`, `?category=`, `?search=`) |
| `POST` | `/api/products` | Admin/Staf | Tambah produk/sparepart baru |
| `GET` | `/api/products/[id]` | Autentikasi | Detail satu produk |
| `PATCH` | `/api/products/[id]` | Admin/Staf | Ubah harga, spesifikasi, atau informasi produk |
| `DELETE` | `/api/products/[id]` | Admin | Hapus produk dari katalog |
| `POST` | `/api/products/[id]/restock` | Admin/Staf | Catat stok masuk secara atomik + audit trail `stock_movements` |

### Tiket & Antrian Servis
| Method | Endpoint | Akses | Deskripsi |
| --- | --- | --- | --- |
| `GET` | `/api/services` | Autentikasi | Admin/staf: seluruh antrian aktif + teknisi; Pelanggan: tiket milik sendiri |
| `POST` | `/api/services` | Autentikasi | Buat tiket servis baru (intake admin atau booking online pelanggan) |
| `POST` | `/api/services/upload` | Admin/Staf | Upload foto kondisi perangkat ke Supabase Storage (`service-photos`) |
| `GET` | `/api/services/[id]` | Autentikasi | Detail tiket servis berdasarkan `id` atau `code` (`SRV-XXXX`) |
| `PATCH` | `/api/services/[id]` | Admin/Staf | Update tahap/status servis, teknisi, hasil diagnosa, dan biaya final |
| `DELETE` | `/api/services/[id]` | Admin | Hapus tiket servis |
| `POST` | `/api/services/[id]/handover` | Admin/Staf | Serah terima unit, aktifkan garansi 30 hari, & catat pendapatan servis |

### Pelacakan Servis & Persetujuan Biaya
| Method | Endpoint | Akses | Deskripsi |
| --- | --- | --- | --- |
| `GET` | `/api/tracking?q=...` | Autentikasi | Lacak status tiket via kode (`SRV-XXXX`) atau no. HP (data sensitif disamarkan) |
| `POST` | `/api/tracking/decision` | Autentikasi | Pelanggan pemilik tiket (atau staf) menyetujui (`approve`) / menolak (`reject`) biaya |

### Kasir POS, Pesanan Online, Laporan & Pelanggan
| Method | Endpoint | Akses | Deskripsi |
| --- | --- | --- | --- |
| `GET` | `/api/sales` | Admin/Staf | Daftar transaksi penjualan & pendapatan servis 45 hari terakhir |
| `POST` | `/api/sales` | Admin/Staf | Proses pembayaran kasir multi-item + potong stok atomik |
| `POST` | `/api/orders` | Autentikasi | Buat pesanan pembelian produk dari halaman detail produk pelanggan |
| `GET` | `/api/reports?period=today\|7d\|month` | Admin/Staf | Hitung Laba Rugi (penjualan, servis, HPP, operasional, metode bayar) |
| `GET` | `/api/customer/summary` | Autentikasi | Ringkasan dashboard Akun pelanggan (stat, perangkat, riwayat servis & beli) |
| `GET` | `/api/customers` | Admin/Staf | Daftar seluruh akun pelanggan terdaftar |
