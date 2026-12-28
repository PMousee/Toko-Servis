import { useRef, useState } from "react";
import { CircleCheck, Clock, House, Laptop, MessageSquareText, Navigation, ShieldCheck, ShoppingCart, Smartphone, User, Wrench } from "lucide-react";
import { serviceSteps } from "../../data.js";

const WA_NUMBER = ""; // isi nomor admin, format 62812xxxx

const nav = [["Beranda", House], ["Produk", ShoppingCart], ["Service", Wrench], ["Lacak", Navigation], ["Akun", User]];
const steps = [
  ["Booking Online", "Pilih perangkat, Masalah, Dan jadwal antar."],
  ["Unit Di Cek teknisi", "Kamu dapat tanda terima dan foto kondisi unit."],
  ["Setujui Biaya", "Diagnosa dan biaya final dikirim, tinggal pilih setuju atau tolak."],
  ["Ambil Unit", "Kabar masuk lewat WhatsApp, garansi servis 30 hari."],
];
const prices = [
  ["Hand Phone", Smartphone, [["Layar Pecah", "450.000"], ["Baterai Drop", "250.000"], ["Port Charger Rusak", "200.000"], ["Lemot Atau Error Software", "200.000"], ["Mati Total"]]],
  ["Laptop", Laptop, [["Layar Pecah", "900.000"], ["Baterai Drop", "450.000"], ["Keyboard Rusak", "350.000"], ["Panas Dan Kipas Berisik", "200.000"], ["Lemot Atau Install Ulang", "100.000"], ["Mati Total"]]],
];
const perks = [
  [ShieldCheck, "Garansi Tertulis", "Barang baru 12 bulan, second 3 bulan, servis 30 hari."],
  [CircleCheck, "Sparepart Original Atau OEM", "Jenisnya kami tulis jelas di diagnosa."],
  [Clock, "Status Transparan", "Setiap perubahan status akan kami kabari lewat WhatsApp."],
];

export default function Beranda({ user, store, onLogout }) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState("");
  const [notice, setNotice] = useState("");
  const [account, setAccount] = useState(false);
  const input = useRef(null);
  const priceRef = useRef(null);
  const queue = `${store.services.length} unit dikerjakan`;

  const go = (label) => {
    setNotice("");
    setAccount(label === "Akun" && !account);
    if (label === "Beranda") window.scrollTo({ top: 0, behavior: "smooth" });
    if (label === "Service") priceRef.current.scrollIntoView({ behavior: "smooth" });
    if (label === "Lacak") input.current.focus();
    if (label === "Produk") setNotice("Halaman Produk belum dibuat.");
  };

  const whatsapp = () => {
    if (!WA_NUMBER) return setNotice("Nomor WhatsApp admin belum diisi.");
    window.open(`https://wa.me/${WA_NUMBER}`, "_blank", "noopener");
  };

  // Nomor servis (angkanya saja) atau nomor HP yang didaftarkan
  const track = (e) => {
    e.preventDefault();
    const digits = query.replace(/\D/g, "");
    const found = digits.length >= 3 && store.services.find((s) =>
      digits.length >= 8 ? s.detail.phone.replace(/\D/g, "") === digits : Number(s.code.replace(/\D/g, "")) === Number(digits));
    setResult(found ? `${found.code} ${found.unit}: ${serviceSteps[found.step]}` : "Data servis tidak ditemukan.");
  };

  return (
    <div className="customer-page customer-page--dark-ink">
      <header className="customer-header customer-header--sticky">
        <div className="customer-header__inner customer-header__inner--wide">
          <div className="customer-header__brand">
            <span className="customer-header__logo">NX</span>
            <p className="customer-header__brand-text customer-header__brand-text--tight"><b>NexService</b>Toko Dan Service HP/Laptop</p>
          </div>
          <nav className="customer-nav customer-nav--tight">
            {nav.map(([label, Icon]) => (
              <button key={label} type="button" onClick={() => go(label)} className={`customer-nav__btn customer-nav__btn--bold ${label === "Beranda" ? "customer-nav__btn--active" : ""}`}>
                <Icon className="customer-nav__icon" />{label}
              </button>
            ))}
            {account && (
              <div className="customer-account-popover">
                <p className="customer-account-popover__name">{user.name}</p>
                <p className="customer-account-popover__email">{user.email}</p>
                <button type="button" onClick={onLogout} className="customer-account-popover__logout">Keluar</button>
              </div>
            )}
          </nav>
          <button type="button" onClick={whatsapp} className="customer-wa-btn customer-wa-btn--alt">
            <MessageSquareText className="customer-nav__icon" />Admin WhatsApp
          </button>
        </div>
        <p role="status" className="customer-header__notice">{notice}</p>
      </header>

      <main className="customer-main customer-main--wide">
        <section className="customer-hero customer-hero--alt">
          <div>
            <h1 className="customer-hero__title">Beli gadget atau service</h1>
            <p className="customer-hero__subtitle">Lihat harga, pantau status servis dari HP atau komputer Anda</p>
            <div className="customer-hero__cards">
              {[[Smartphone, "Beli HP Atau Laptop", "Baru dan Second, Bergaransi Toko. Ada bantuan memilih sesuai kebutuhan anda", "Produk"],
                [Wrench, "Service Electronic", "Booking, Perkiraan Biaya, Status Pengerjaan", "Service"]].map(([Icon, title, text, target]) => (
                <button key={title} type="button" onClick={() => go(target)} className="customer-card customer-card--soft customer-feature-card">
                  <span className="customer-feature-card__icon"><Icon /></span>
                  <b className="customer-feature-card__title">{title}</b>
                  <span className="customer-feature-card__text">{text}</span>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={track} className="customer-card customer-card--soft customer-track-card">
            <div className="customer-track-card__head">
              <h2 className="customer-track-card__title">Sudah menitipkan unit? Cek Statusnya</h2>
              <Navigation className="customer-track-card__icon" />
            </div>
            <p className="customer-track-card__desc">Tanpa Login, Bisa juga pakai nomor yang di daftarkan</p>
            <input ref={input} value={query} onChange={(e) => { setQuery(e.target.value); setResult(""); }} required aria-label="Nomor servis atau nomor HP" placeholder="Contoh: SRV-2048 atau 0812xxxx" className="customer-track-card__input" />
            <button className="customer-track-card__btn">Cek Status Servis</button>
            <p role="status" className="customer-track-card__status">{result}</p>
            <p className="customer-track-card__queue">Antrian servis hari ini:<b>{queue}</b></p>
          </form>
        </section>

        <section>
          <h2 className="customer-section-title">Cara Servis Di Sini</h2>
          <ol className="customer-steps-grid">
            {steps.map(([title, text], i) => (
              <li key={title} className="customer-card customer-card--soft customer-step-card">
                <span className="customer-step-card__num">{i + 1}</span>
                <b className="customer-step-card__title">{title}</b>
                <p className="customer-step-card__text">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section ref={priceRef} className="customer-section-scroll">
          <div className="customer-section-head">
            <h2 className="customer-section-title" style={{ marginBottom: 0 }}>Perkiraan Biaya Servis</h2>
            <p>Harga final ditentukan setelah unit dicek. Kamu bisa menolak tanpa biaya perbaikan</p>
          </div>
          <div className="customer-prices-grid customer-prices-grid--md">
            {prices.map(([title, Icon, list]) => (
              <div key={title} className="customer-card customer-card--soft customer-price-card">
                <h3 className="customer-price-card__title"><Icon className="customer-price-card__icon" />{title}</h3>
                <dl>
                  {list.map(([name, price]) => (
                    <div key={name} className="customer-price-row">
                      <dt>{name}</dt>
                      <dd className={`customer-price-val ${price ? "" : "customer-price-val--check"}`}>{price ? `Mulai Rp ${price}` : "Cek Dulu"}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </section>

        <section className="customer-perks-grid customer-perks-grid--md">
          {perks.map(([Icon, title, text]) => (
            <div key={title} className="customer-card customer-card--soft customer-perk-card">
              <span className="customer-perk-card__icon"><Icon /></span>
              <p className="customer-perk-card__text">
                <b className="customer-perk-card__title">{title}</b>{text}
              </p>
            </div>
          ))}
        </section>
      </main>

      <footer className="customer-footer">
        <div className="customer-footer__inner customer-footer__inner--wide">
          <p><b>NexService</b>, Jl. Braga No.50</p>
          <p>Buka setiap Hari 09:00 sampai 21:00</p>
          <p>Antrian servis hari ini: {queue}</p>
        </div>
      </footer>
    </div>
  );
}
