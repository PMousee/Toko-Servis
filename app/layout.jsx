import "./globals.css";

export const metadata = {
  title: "Dashboard Toko",
  description: "Dashboard manajemen toko, kasir, stok, layanan, dan laporan.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
