# Dashboard Toko — Next.js

Aplikasi dashboard toko berbasis React yang menggunakan **Next.js 16.5.3 App Router**. Vite dan server Node.js custom tidak digunakan; development dan production dijalankan melalui Next.js.

## Persyaratan
- Node.js 20.9 atau lebih baru
- Next.js 16.5.3 (sudah dipatok di `package.json`)
- npm

## Instalasi
```bash
npm install
```

## Development
```bash
npm run dev
```
Buka http://localhost:3000.

## Production
```bash
npm run build
npm start
```

## Struktur utama
```text
app/
  globals.css   # Tailwind CSS dan style global
  layout.jsx    # Root layout dan metadata Next.js
  page.jsx      # Halaman utama (Client Component)
src/
  Root.jsx      # Alur login dan pemilihan dashboard
  App.jsx       # Dashboard admin
  components/   # Komponen dashboard
  pelanggan/    # Halaman pelanggan
  data.js       # Data contoh
  store.js      # State/data store sisi browser
```

## Catatan
- Halaman utama menggunakan Client Component karena aplikasi memakai React state, `localStorage`, dan API browser.
- Login, akun, dan data masih berupa contoh di sisi browser (`localStorage`/state), belum memakai database atau autentikasi backend. Kredensial admin demo: nomor `080000000000`, kata sandi `admin123`.
