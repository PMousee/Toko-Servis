import { useRef, useState } from "react";
import { BadgeCheck, Clock, House, Laptop, MessageSquareText, Send, ShieldCheck, ShoppingCart, Smartphone, User, Wrench } from "lucide-react";
import Akun from "./Akun.jsx";
import Produk from "./Produk.jsx";
import BookingService from "./BookingService.jsx";
import Lacak from "./Lacak.jsx";
import { serviceSteps } from "../data.js";

const steps = [
  ["Booking Online", "Pilih perangkat, Masalah, Dan jadwal antar."],
  ["Unit Di Cek teknisi", "Kamu dapat tanda terima dan foto kondisi unit."],
  ["Setujui Biaya", "Diagnosa dan biaya final dikirim, tinggal pilih setuju atau tolak."],
  ["Ambil Unit", "Kabar masuk lewat WhatsApp, garansi servis 30 hari."],
];
const prices = [
  ["Hand Phone", Smartphone, [["Layar Pecah", 450], ["Baterai Drop", 250], ["Port Charger Rusak", 200], ["Lemot Atau Error Software", 200], ["Mati Total"]]],
  ["Laptop", Laptop, [["Layar Pecah", 900], ["Baterai Drop", 450], ["Keyboard Rusak", 350], ["Panas Dan Kipas Berisik", 200], ["Lemot Atau Install Ulang", 100], ["Mati Total"]]],
];
const perks = [
  [ShieldCheck, "Garansi Tertulis", "Barang baru 12 bulan, second 3 bulan, servis 30 hari."],
  [BadgeCheck, "Sparepart Original Atau OEM", "Jenisnya kami tulis jelas di diagnosa."],
  [Clock, "Status Transparan", "Setiap perubahan status akan kami kabari lewat WhatsApp."],
];

export default function Beranda({ store, user, onAuth, onLogout }) {
  const [view, setView] = useState("beranda"); // "beranda" | "produk" | "akun"
  const [query, setQuery] = useState("");
  const [result, setResult] = useState("");
  const input = useRef(null);
  const queue = `${store.services.length} unit dikerjakan`;
  // Kembali ke Beranda dulu kalau sedang di halaman lain
  const home = (then) => {
    setView("beranda");
    setTimeout(then);
  };
  const go = (id) => home(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }));

  const check = (e) => {
    e.preventDefault();
    const q = query.trim().toUpperCase().replace(/^NX/, "SRV");
    const found = store.services.find((s) => s.code === q || s.detail.phone.replace(/\D/g, "") === q.replace(/[\s-]/g, ""));
    setResult(found ? `${found.code}, ${found.unit}: ${serviceSteps[found.step]}` : "Unit tidak ditemukan.");
  };

  const nav = [
    ["Beranda", House, () => home(() => window.scrollTo({ top: 0, behavior: "smooth" }))],
    ["Produk", ShoppingCart, () => { setView("produk"); window.scrollTo({ top: 0, behavior: "smooth" }); }],
    ["Service", Wrench, () => { setView("service"); window.scrollTo({ top: 0, behavior: "smooth" }); }],
    ["Lacak", Send, () => { setView("lacak"); window.scrollTo({ top: 0, behavior: "smooth" }); }],
    [user ? user.name.split(" ")[0] : "Akun", User, () => setView("akun")],
  ];

  const activeNav = view === "produk" ? 1 : view === "service" ? 2 : view === "lacak" ? 3 : view === "akun" ? 4 : 0;

  return (
    <div className="customer-page">
      <header className="customer-header">
        <div className="customer-header__inner">
          <div className="customer-header__brand">
            <span className="customer-header__logo">NX</span>
            <p className="customer-header__brand-text"><b>NexService</b>Toko Dan Service HP/Laptop</p>
          </div>
          <nav className="customer-nav">
            {nav.map(([label, Icon, onClick], i) => (
              <button key={i} type="button" onClick={onClick} className={`customer-nav__btn ${i === activeNav ? "customer-nav__btn--active" : ""}`}>
                <Icon className="customer-nav__icon" />{label}
              </button>
            ))}
          </nav>
          <a href="https://wa.me/" target="_blank" rel="noreferrer" className="customer-wa-btn">
            <MessageSquareText />Admin WhatsApp
          </a>
        </div>
      </header>

      {view === "akun" && (
        <Akun
          user={user}
          onAuth={onAuth}
          onLogout={onLogout}
          onHome={() => setView("beranda")}
          onTrack={() => { setView("lacak"); window.scrollTo({ top: 0, behavior: "smooth" }); }}
          onBook={() => { setView("service"); window.scrollTo({ top: 0, behavior: "smooth" }); }}
        />
      )}
      {view === "produk" && <Produk />}
      {view === "service" && (
        <BookingService
          store={store}
          user={user}
          onHome={() => home(() => window.scrollTo({ top: 0, behavior: "smooth" }))}
          onTrack={() => { setView("lacak"); window.scrollTo({ top: 0, behavior: "smooth" }); }}
        />
      )}
      {view === "lacak" && <Lacak store={store} />}

      {/* Disembunyikan supaya isian Cek Status tidak hilang */}
      <main hidden={view !== "beranda"} style={view !== "beranda" ? { display: "none" } : undefined} className="customer-main">
        <section className="customer-hero">
          <div>
            <h1 className="customer-hero__title">Beli gadget atau service</h1>
            <p className="customer-hero__subtitle">Lihat harga, pantau status servis dari HP atau komputer Anda</p>
            <div className="customer-hero__cards">
              {[[Smartphone, "Beli HP Atau Laptop", "Baru dan Second, Bergaransi Toko. Ada bantuan memilih sesuai kebutuhan anda"], [Wrench, "Service Electronic", "Booking, Perkiraan Biaya, Status Pengerjaan"]].map(([Icon, title, text]) => (
                <div key={title} className="customer-card customer-feature-card">
                  <span className="customer-feature-card__icon"><Icon /></span>
                  <h2 className="customer-feature-card__title">{title}</h2>
                  <p className="customer-feature-card__text">{text}</p>
                </div>
              ))}
            </div>
          </div>
          <form onSubmit={check} className="customer-card customer-track-card">
            <div className="customer-track-card__head">
              <h2 className="customer-track-card__title">Sudah menitipkan unit? Cek Statusnya</h2>
              <Send className="customer-track-card__icon" />
            </div>
            <p className="customer-track-card__desc">Tanpa Login, Bisa juga pakai nomor yang di daftarkan</p>
            <input ref={input} value={query} onChange={(e) => setQuery(e.target.value)} required aria-label="Nomor servis atau WhatsApp" placeholder="Contoh: SRV-2048 atau 0812xxxx" className="customer-track-card__input" />
            <button className="customer-track-card__btn">Cek Status Servis</button>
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
                      <dd className={`customer-price-val ${price ? "" : "customer-price-val--check"}`}>{price ? `Mulai Rp ${price}.000` : "Cek Dulu"}</dd>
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
