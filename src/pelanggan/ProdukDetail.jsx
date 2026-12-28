import { useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  Laptop,
  MessageSquareText,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Star,
  Store,
  X,
} from "lucide-react";

const rupiah = (n) => `Rp ${n.toLocaleString("id-ID")}`;

const EXTRA_INFO = {
  "iphone-13": {
    variants: ["128GB", "256GB"],
    warranty: "Garansi Resmi 12 Bulan",
    stockCount: 4,
    desc: "Apple iPhone 13 dengan chip A15 Bionic super cepat, layar Super Retina XDR OLED 6.1 inci yang tajam, dan kamera ganda 12MP untuk hasil foto jernih di berbagai kondisi cahaya.",
    specs: [
      ["Layar", '6.1" Super Retina XDR OLED'],
      ["Chipset", "Apple A15 Bionic"],
      ["Kamera", "Dual 12MP (Wide + Ultra Wide)"],
      ["Kondisi", "Baru, segel / fullset original"],
      ["Garansi", "12 Bulan NexService / Resmi"],
    ],
  },
  "lenovo-loq-15": {
    variants: ["16GB / 512GB", "16GB / 1TB"],
    warranty: "Garansi Resmi 24 Bulan",
    stockCount: 7,
    desc: "Laptop gaming & produktivitas bertenaga dengan prosesor Intel Core i7 dan GPU NVIDIA RTX 4060. Cocok untuk gaming berat, editing video, dan rendering 3D.",
    specs: [
      ["Prosesor", "Intel Core i7"],
      ["Grafis", "NVIDIA GeForce RTX 4060"],
      ["RAM", "16GB DDR5"],
      ["Warna", "Luna Gray"],
      ["Garansi", "24 Bulan Resmi Lenovo"],
    ],
  },
  "asus-tuf-a15": {
    variants: ["8GB / 512GB", "16GB / 512GB"],
    warranty: "Garansi Toko 3 Bulan",
    stockCount: 2,
    desc: "ASUS TUF Gaming A15 second mulus siap pakai, sudah melewati pengecekan teknisi NexService. Performa kencang dengan Ryzen 7 dan RTX 3050.",
    specs: [
      ["Prosesor", "AMD Ryzen 7"],
      ["Grafis", "NVIDIA GeForce RTX 3050"],
      ["Kondisi", "Second mulus, sudah QC teknisi"],
      ["Kelengkapan", "Unit + charger original"],
      ["Garansi", "3 Bulan Toko NexService"],
    ],
  },
  "iphone-15": {
    variants: ["128GB", "256GB"],
    warranty: "Garansi Resmi 12 Bulan",
    stockCount: 9,
    desc: "Apple iPhone 15 hadir dengan port USB-C, fitur Dynamic Island, dan kamera utama 48MP yang detail. Pilihan ideal untuk upgrade harian maupun konten.",
    specs: [
      ["Layar", '6.1" Super Retina XDR OLED'],
      ["Fitur Utama", "Dynamic Island, USB-C"],
      ["Kamera", "48MP Main + 12MP Ultra Wide"],
      ["Kondisi", "Baru, fullset original"],
      ["Garansi", "12 Bulan NexService / Resmi"],
    ],
  },
};

function BuyModal({ product, variant, qty, onClose }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [method, setMethod] = useState("Ambil di Toko");
  const [done, setDone] = useState(false);

  const total = product.price * qty;

  const submit = (e) => {
    e.preventDefault();
    setDone(true);
  };

  return (
    <div className="produk-modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="produk-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="beli-produk-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="produk-modal__header">
          <div>
            <h2 id="beli-produk-title" className="produk-modal__title">
              {done ? "Pesanan Dicatat" : "Konfirmasi Pembelian"}
            </h2>
            <p className="produk-modal__subtitle">
              {done
                ? "Admin NexService akan segera menghubungi nomor WhatsApp kamu."
                : `${product.name} · ${variant} · ${qty} unit`}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="produk-modal__close">
            <X />
          </button>
        </div>

        {done ? (
          <div className="pdetail-done">
            <CheckCircle2 className="pdetail-done__icon" />
            <p className="pdetail-done__summary">
              Total pesanan: <strong>{rupiah(total)}</strong>
            </p>
            <p className="pdetail-done__meta">
              Atas nama {name} ({phone}) · {method}
            </p>
            <button type="button" onClick={onClose} className="pdetail-btn pdetail-btn--buy pdetail-btn--full">
              Selesai
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="pdetail-order-form">
            <label className="pdetail-order-label">
              Nama Lengkap
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama kamu"
                className="pdetail-order-input"
              />
            </label>
            <label className="pdetail-order-label">
              Nomor WhatsApp
              <input
                required
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="pdetail-order-input"
              />
            </label>
            <div className="pdetail-order-label">
              Pengambilan / Pengiriman
              <div className="produk-chips">
                {["Ambil di Toko", "Kurir / Kirim"].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setMethod(opt)}
                    className={`produk-chip produk-chip--bordered ${method === opt ? "produk-chip--active" : ""}`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
            <div className="pdetail-order-total">
              <span>Total Harga ({qty} unit)</span>
              <strong>{rupiah(total)}</strong>
            </div>
            <button type="submit" className="pdetail-btn pdetail-btn--buy pdetail-btn--full">
              Buat Pesanan
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ProdukDetail({ product, onBack }) {
  const info = EXTRA_INFO[product.id] ?? {
    variants: ["Standar"],
    warranty: "Garansi Toko",
    stockCount: 5,
    desc: product.spec,
    specs: [
      ["Kategori", product.category],
      ["Kondisi", product.condition],
      ["Spesifikasi", product.spec],
    ],
  };

  const [variant, setVariant] = useState(info.variants[0]);
  const [qty, setQty] = useState(1);
  const [activeThumb, setActiveThumb] = useState(0);
  const [buyOpen, setBuyOpen] = useState(false);
  const [notice, setNotice] = useState("");

  const Icon = product.category === "Laptop" ? Laptop : Smartphone;
  const thumbs = ["Tampak Depan", "Tampak Belakang", "Detail Layar"];

  const askStock = () => {
    const text = `Halo Admin NexService, apakah stok ${product.name} (${variant}) sebanyak ${qty} unit masih tersedia?`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setNotice(`Pesan tanya stok siap dikirim: "${text}"`);
  };

  return (
    <main className="produk-main">
      <button type="button" onClick={onBack} className="pdetail-back">
        <ArrowLeft /> Kembali ke Produk
      </button>

      <section className="pdetail-card">
        <div className="pdetail-gallery">
          <div className="pdetail-main-img">
            <Icon className="pdetail-main-img__icon" strokeWidth={1.2} />
            <span className="pdetail-main-img__label">{thumbs[activeThumb]}</span>
          </div>
          <div className="pdetail-thumbs">
            {thumbs.map((label, i) => (
              <button
                key={label}
                type="button"
                onClick={() => setActiveThumb(i)}
                className={`pdetail-thumb ${activeThumb === i ? "pdetail-thumb--active" : ""}`}
                aria-label={label}
              >
                <Icon className="pdetail-thumb__icon" strokeWidth={1.4} />
              </button>
            ))}
          </div>
        </div>

        <div className="pdetail-info">
          <div className="produk-card__badges">
            <span className="produk-badge produk-badge--cond">{product.condition}</span>
            <span className={`produk-badge produk-badge--${product.stockTone}`}>
              {product.stockLabel}
            </span>
          </div>

          <h1 className="pdetail-title">{product.name}</h1>

          <div className="pdetail-rating">
            <span className="pdetail-rating__stars">
              <Star className="produk-card__star" />
              <strong>{product.rating}</strong>
            </span>
            <span>|</span>
            <span>{product.sold} Terjual</span>
            <span>|</span>
            <span>Stok: {info.stockCount} unit</span>
          </div>

          <div className="pdetail-price-box">
            <p className="pdetail-price">{rupiah(product.price)}</p>
            <p className="pdetail-warranty">{info.warranty}</p>
          </div>

          <div className="pdetail-option">
            <span className="pdetail-option__label">Varian</span>
            <div className="produk-chips">
              {info.variants.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVariant(v)}
                  className={`produk-chip produk-chip--bordered ${variant === v ? "produk-chip--active" : ""}`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          <div className="pdetail-option">
            <span className="pdetail-option__label">Jumlah</span>
            <div className="pdetail-qty-row">
              <div className="pdetail-qty">
                <button
                  type="button"
                  onClick={() => setQty((n) => Math.max(1, n - 1))}
                  disabled={qty <= 1}
                  aria-label="Kurangi jumlah"
                >
                  <Minus />
                </button>
                <span>{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((n) => Math.min(info.stockCount, n + 1))}
                  disabled={qty >= info.stockCount}
                  aria-label="Tambah jumlah"
                >
                  <Plus />
                </button>
              </div>
              <span className="pdetail-qty__note">Tersisa {info.stockCount} unit</span>
            </div>
          </div>

          <div className="pdetail-actions">
            <button type="button" onClick={askStock} className="pdetail-btn pdetail-btn--ask">
              <MessageSquareText /> Tanya Stock ke Admin
            </button>
            <button type="button" onClick={() => setBuyOpen(true)} className="pdetail-btn pdetail-btn--buy">
              <ShoppingBag /> Beli Sekarang
            </button>
          </div>

          {notice && (
            <p role="status" className="pdetail-notice">
              {notice}
            </p>
          )}

          <div className="pdetail-perks">
            <span><ShieldCheck /> Garansi Tertulis</span>
            <span><BadgeCheck /> Cek Unit Dulu</span>
            <span><Store /> Ambil di Jl. Braga No.50</span>
          </div>
        </div>
      </section>

      <section className="pdetail-desc-card">
        <h2 className="pdetail-section-title">Spesifikasi Produk</h2>
        <dl className="pdetail-specs">
          {info.specs.map(([label, value]) => (
            <div key={label} className="pdetail-specs__row">
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>

        <h2 className="pdetail-section-title pdetail-section-title--spaced">Deskripsi Produk</h2>
        <p className="pdetail-desc">{info.desc}</p>
      </section>

      {buyOpen && (
        <BuyModal
          product={product}
          variant={variant}
          qty={qty}
          onClose={() => setBuyOpen(false)}
        />
      )}
    </main>
  );
}
