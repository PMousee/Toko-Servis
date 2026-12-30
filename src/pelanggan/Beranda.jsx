import { useRef, useState } from "react";
import { BadgeCheck, Clock, House, Laptop, MessageSquareText, Send, ShieldCheck, ShoppingCart, Smartphone, User, Wrench } from "lucide-react";
import Akun from "./Akun.jsx";
import Produk from "./Produk.jsx";
import BookingService from "./BookingService.jsx";
import Lacak from "./Lacak.jsx";
import Logo from "../components/Logo.jsx";
import { STATUS_LABELS } from "../lib/api/mappers.js";

const steps = [
  ["Booking Online", "Pilih perangkat, Masalah, Dan jadwal antar."],
  ["Unit Di Cek teknisi", "Kamu dapat tanda terima dan foto kondisi unit."],
  ["Setujui Biaya", "Diagnosa dan biaya final dikirim, tinggal pilih setuju atau tolak."],
  ["Ambil Unit", "Kabar masuk lewat WhatsApp, garansi servis 30 hari."],
];
const defaultPrices = [
  ["Hand Phone", Smartphone, [["Layar Pecah", 450000], ["Baterai Drop", 250000], ["Port Charger Rusak", 200000], ["Lemot Atau Error Software", 200000], ["Kerusakan yang belum teridentifikasi", 0]]],
  ["Laptop", Laptop, [["Layar Pecah", 900000], ["Baterai Drop", 450000], ["Keyboard Rusak", 350000], ["Panas Dan Kipas Berisik", 200000], ["Lemot Atau Install Ulang", 100000], ["Kerusakan yang belum teridentifikasi", 0]]],
];
const perks = [
  [ShieldCheck, "Garansi Tertulis", "Barang baru 12 bulan, second 3 bulan, servis 30 hari."],
  [BadgeCheck, "Sparepart Original Atau OEM", "Jenisnya kami tulis jelas di diagnosa."],
  [Clock, "Status Transparan", "Setiap perubahan status akan kami kabari lewat WhatsApp."],
];

const WA_NUMBER = process.env.NEXT_PUBLIC_STORE_WHATSAPP || "6289699128498";

export default function Beranda({ store, user, onAuth, onLogout }) {
  const [view, setView] = useState("beranda"); // "beranda" | "produk" | "service" | "lacak" | "akun"
  const [trackQuery, setTrackQuery] = useState("");
  const [query, setQuery] = useState("");
  const [result, setResult] = useState("");
  const [checking, setChecking] = useState(false);
  const input = useRef(null);

  const queue = `${store.queueCount ?? store.services.length} unit dikerjakan`;

  const sp = store.customerSummary?.servicePrices;
  const prices =
    sp?.HP?.length || sp?.Laptop?.length
      ? [
          ["Hand Phone", Smartphone, (sp.HP || []).map((r) => [r.label, r.price])],
          ["Laptop", Laptop, (sp.Laptop || []).map((r) => [r.label, r.price])],
        ]
      : defaultPrices;

  // Kembali ke Beranda dulu kalau sedang di halaman lain
  const home = (then) => {
    setView("beranda");
    setTimeout(then);
  };

  const openTrack = (code = "") => {
    if (typeof code === "string" && code.trim()) {
      setTrackQuery(code.trim());
    }
    setView("lacak");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const check = async (e) => {
    e.preventDefault();
    if (checking || !query.trim()) return;
    setChecking(true);
    setResult("Mencari status servis...");
    try {
      const found = await store.trackService(query.trim());
      const label = STATUS_LABELS[found.status] || found.status;
      setResult(`${found.code}, ${found.unit_name}: ${label}`);
    } catch (err) {
      setResult(err.message || "Unit tidak ditemukan.");
    } finally {
      setChecking(false);
    }
  };

  const nav = [
    ["Beranda", House, () => home(() => window.scrollTo({ top: 0, behavior: "smooth" }))],
    ["Produk", ShoppingCart, () => { setView("produk"); window.scrollTo({ top: 0, behavior: "smooth" }); }],
    ["Service", Wrench, () => { setView("service"); window.scrollTo({ top: 0, behavior: "smooth" }); }],
    ["Lacak", Send, () => openTrack("")],
    [user ? user.name.split(" ")[0] : "Akun", User, () => setView("akun")],
  ];

  const activeNav = view === "produk" ? 1 : view === "service" ? 2 : view === "lacak" ? 3 : view === "akun" ? 4 : 0;

  return (
    <div className="customer-page">
      <header className="customer-header">
        <div className="customer-header__inner">
          <div className="customer-header__brand">
            <Logo className="customer-header__logo" />
            <p className="customer-header__brand-text"><b>NexService</b>Toko Dan Service HP/Laptop</p>
          </div>
          <nav className="customer-nav">
            {nav.map(([label, Icon, onClick], i) => (
              <button key={i} type="button" onClick={onClick} className={`customer-nav__btn ${i === activeNav ? "customer-nav__btn--active" : ""}`}>
                <Icon className="customer-nav__icon" />{label}
              </button>
            ))}
          </nav>
          <a href={`https://wa.me/${WA_NUMBER}`} target="_blank" rel="noreferrer" className="customer-wa-btn">
            <MessageSquareText />Customer Service
          </a>
        </div>
      </header>

      {view === "akun" && (
        <Akun
          store={store}
          user={user}
          onAuth={onAuth}
          onLogout={onLogout}
          onHome={() => setView("beranda")}
          onTrack={(code) => openTrack(typeof code === "string" ? code : "")}
          onBook={() => { setView("service"); window.scrollTo({ top: 0, behavior: "smooth" }); }}
        />
      )}
      {view === "produk" && <Produk store={store} user={user} />}
      {view === "service" && (
        <BookingService
          store={store}
          user={user}
          onHome={() => home(() => window.scrollTo({ top: 0, behavior: "smooth" }))}
          onTrack={(code) => openTrack(typeof code === "string" ? code : "")}
        />
      )}
      {view === "lacak" && <Lacak key={trackQuery || "default"} store={store} user={user} initialQuery={trackQuery} />}

      {/* Disembunyikan supaya isian Cek Status tidak hilang */}
      <main hidden={view !== "beranda"} style={view !== "beranda" ? { display: "none" } : undefined} className="customer-main">
        <section className="customer-hero">
          <div>
            <h1 className="customer-hero__title">Beli gadget atau service</h1>
            <p className="customer-hero__subtitle">Lihat harga, pantau status servis dari HP atau komputer Anda</p>
            <div className="customer-hero__cards">
              {[
                [Smartphone, "Beli HP Atau Laptop", "Baru dan Second, Bergaransi Toko. Ada bantuan memilih sesuai kebutuhan anda", "produk"],
                [Wrench, "Service Electronic", "Booking, Perkiraan Biaya, Status Pengerjaan", "service"],
              ].map(([Icon, title, text, targetView]) => (
                <button
                  key={title}
                  type="button"
                  onClick={() => {
                    setView(targetView);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="customer-card customer-feature-card customer-feature-card--interactive"
                >
                  <span className="customer-feature-card__icon"><Icon /></span>
                  <h2 className="customer-feature-card__title">{title}</h2>
                  <p className="customer-feature-card__text">{text}</p>
                </button>
              ))}
            </div>
          </div>
          <form onSubmit={check} className="customer-card customer-track-card">
            <div className="customer-track-card__head">
              <h2 className="customer-track-card__title">Sudah menitipkan unit? Cek Statusnya</h2>
              <Send className="customer-track-card__icon" />
            </div>
            <p className="customer-track-card__desc">Tanpa Login, Bisa juga pakai nomor yang di daftarkan</p>
            <input ref={input} value={query} onChange={(e) => setQuery(e.target.value)} required disabled={checking} aria-label="Nomor servis atau WhatsApp" placeholder="Contoh: SRV-2048 atau 0812xxxx" className="customer-track-card__input" />
            <button className="customer-track-card__btn" disabled={checking}>
              {checking ? "Mencari..." : "Cek Status Servis"}
            </button>
            <p role="status" className="customer-track-card__status">{result}</p>
            <p className="customer-track-card__queue">Antrian servis hari ini:<b>{queue}</b></p>
          </form>
        </section>

        <section id="cara">
          <h2 className="customer-section-title">Cara Servis Di Sini</h2>
          <ol className="customer-steps-grid">
            {steps.map(([title, text], i) => (
              <li key={title} className="customer-card customer-step-card">
                <span className="customer-step-card__num">{i + 1}</span>
                <h3 className="customer-step-card__title">{title}</h3>
                <p className="customer-step-card__text">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <div className="customer-section-head">
            <h2 className="customer-section-title" style={{ marginBottom: 0 }}>Perkiraan Biaya Servis</h2>
            <p>Harga final ditentukan setelah unit dicek. Kamu bisa menolak tanpa biaya perbaikan</p>
          </div>
          <div className="customer-prices-grid">
            {prices.map(([title, Icon, rows]) => (
              <div key={title} className="customer-card customer-price-card">
                <h3 className="customer-price-card__title"><Icon className="customer-price-card__icon" />{title}</h3>
                <dl>
                  {rows.map(([name, price]) => (
                    <div key={name} className="customer-price-row">
                      <dt>{name}</dt>
                      <dd className="customer-price-val">
                        {price ? `Mulai Rp ${Number(price).toLocaleString("id-ID")}` : "Cek Dulu"}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </section>

        <section className="customer-perks-grid">
          {perks.map(([Icon, title, text]) => (
            <div key={title} className="customer-card customer-perk-card">
              <span className="customer-perk-card__icon"><Icon /></span>
              <div>
                <h3 className="customer-perk-card__title">{title}</h3>
                <p className="customer-perk-card__text">{text}</p>
              </div>
            </div>
          ))}
        </section>
      </main>

      <footer className="customer-footer">
        <div className="customer-footer__inner">
          <p><b style={{ fontFamily: "var(--font-mulish)" }}>NexService</b>, Jl. Braga No.50</p>
          <p>Buka setiap Hari 09:00 sampai 21:00</p>
          <p>Antrian servis hari ini: {queue}</p>
        </div>
      </footer>
    </div>
  );
}
