import Link from "next/link";
import Logo from "../../src/components/Logo.jsx";

export const metadata = {
  title: "Syarat & Ketentuan — NexService",
  description: "Syarat dan Ketentuan penggunaan aplikasi NexService.",
};

export default function TermsPage() {
  return (
    <main className="login-page">
      <article className="login-form" style={{ maxWidth: "760px" }}>
        <div>
          <div className="login-form__brand">
            <Logo className="login-form__logo" />
            <span>NexService</span>
          </div>
          <h1 className="login-form__title">Syarat &amp; Ketentuan</h1>
          <p className="login-form__subtitle">Terakhir diperbarui: 30 Desember 2026</p>
        </div>

        <section style={{ display: "flex", flexDirection: "column", gap: "0.75rem", fontSize: "0.9375rem", lineHeight: 1.65, color: "#33394a" }}>
          <p>
            Dengan membuat akun atau menggunakan layanan <strong>NexService</strong>, Anda menyetujui syarat penggunaan berikut:
          </p>

          <h2 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#1a1b21", marginTop: "0.5rem" }}>1. Akun Pengguna</h2>
          <p>
            Pengguna bertanggung jawab menjaga kerahasiaan kredensial akun dan memberikan informasi perangkat serta kontak
            yang akurat untuk keperluan booking servis maupun transaksi pembelian.
          </p>

          <h2 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#1a1b21", marginTop: "0.5rem" }}>2. Layanan Servis &amp; Persetujuan Biaya</h2>
          <p>
            Pengerjaan perbaikan dilakukan setelah teknisi menginput hasil diagnosa dan pelanggan menyetujui estimasi biaya
            melalui sistem pelacakan NexService. Pembayaran unit servis yang siap diambil dilakukan melalui kasir toko.
          </p>

          <h2 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#1a1b21", marginTop: "0.5rem" }}>3. Garansi &amp; Pengembalian</h2>
          <p>
            Setiap layanan servis dilengkapi garansi sesuai ketentuan yang tertera pada tiket servis, dan pengajuan klaim
            garansi maupun retur barang mengikuti verifikasi nota/invoice resmi NexService.
          </p>
        </section>

        <Link href="/" className="login-form__submit login-form__link-btn">
          Kembali ke NexService
        </Link>
      </article>
    </main>
  );
}
