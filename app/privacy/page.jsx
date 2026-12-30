import Link from "next/link";
import Logo from "../../src/components/Logo.jsx";

export const metadata = {
  title: "Kebijakan Privasi — NexService",
  description: "Kebijakan Privasi layanan toko dan servis HP/Laptop NexService.",
};

export default function PrivacyPolicyPage() {
  return (
    <main className="login-page">
      <article className="login-form" style={{ maxWidth: "760px" }}>
        <div>
          <div className="login-form__brand">
            <Logo className="login-form__logo" />
            <span>NexService</span>
          </div>
          <h1 className="login-form__title">Kebijakan Privasi</h1>
          <p className="login-form__subtitle">Terakhir diperbarui: 30 Desember 2026</p>
        </div>

        <section style={{ display: "flex", flexDirection: "column", gap: "0.75rem", fontSize: "0.9375rem", lineHeight: 1.65, color: "#33394a" }}>
          <p>
            <strong>NexService</strong> (Toko &amp; Service Centre HP dan Laptop) menghargai privasi setiap pelanggan.
            Dokumen ini menjelaskan data apa saja yang kami kumpulkan dan bagaimana kami menggunakannya.
          </p>

          <h2 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#1a1b21", marginTop: "0.5rem" }}>1. Data yang Kami Kumpulkan</h2>
          <p>
            Saat Anda mendaftar, masuk menggunakan email atau akun Google, memesan produk, atau mengajukan layanan servis,
            kami mengumpulkan nama lengkap, alamat email, nomor WhatsApp, alamat pengiriman/penjemputan, serta riwayat
            transaksi, servis, dan klaim garansi Anda.
          </p>

          <h2 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#1a1b21", marginTop: "0.5rem" }}>2. Penggunaan Data</h2>
          <p>
            Data digunakan secara eksklusif untuk autentikasi akun, pelacakan progres servis, persetujuan biaya perbaikan,
            pengelolaan kartu garansi, pencatatan transaksi kasir, dan komunikasi layanan pelanggan. Kami tidak menjual atau
            membagikan data pribadi Anda kepada pihak ketiga untuk keperluan iklan.
          </p>

          <h2 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#1a1b21", marginTop: "0.5rem" }}>3. Keamanan &amp; Penyimpanan</h2>
          <p>
            Seluruh data disimpan secara terenkripsi pada infrastruktur Supabase dengan kontrol akses berbasis peran (Row
            Level Security) dan sesi cookie aman (`HttpOnly`).
          </p>

          <h2 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#1a1b21", marginTop: "0.5rem" }}>4. Hak Pengguna &amp; Kontak</h2>
          <p>
            Anda dapat memperbarui informasi profil Anda kapan saja melalui halaman Akun, atau menghubungi admin NexService
            untuk permintaan penghapusan data akun.
          </p>
        </section>

        <Link href="/" className="login-form__submit login-form__link-btn">
          Kembali ke NexService
        </Link>
      </article>
    </main>
  );
}
