import "./globals.css";

export const metadata = {
  title: "NexService",
  description: "NexService — Toko dan service HP/Laptop, kasir, stok, layanan, dan laporan.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
