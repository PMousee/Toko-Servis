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
  Truck,
  X,
} from "lucide-react";

import { calcInstallmentQuote, INSTALLMENT_TENORS } from "../lib/installments.js";

const rupiah = (n) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;
const WA_NUMBER = process.env.NEXT_PUBLIC_STORE_WHATSAPP || "6289699128498";
const DELIVERY_METHOD = "Kurir / Kirim";

function BuyModal({ store, user, product, variant, qty, onClose }) {
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [shippingAddress, setShippingAddress] = useState(
    store?.customerSummary?.profile?.address || user?.address || "",
  );
  const [paymentMethod, setPaymentMethod] = useState("Transfer");
  const [installmentTenor, setInstallmentTenor] = useState(3);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState(null);

  const total = product.price * qty;
  const isCicilan = paymentMethod === "Cicilan";
  const quote = calcInstallmentQuote(total, installmentTenor);

  const waUrl = (() => {
    const invoiceLabel = order?.invoice_code ? `#${order.invoice_code}` : "-";
    const payLine = isCicilan
      ? `- Metode Pembayaran: Cicilan ${quote.months} Bulan (Bunga ${quote.rate}% · Total ${rupiah(quote.totalWithInterest)} · ${rupiah(quote.monthlyAmount)}/bulan)`
      : "- Metode Pembayaran: Transfer / Bayar Penuh";
    const lines = [
      "Halo Customer Service NexService, saya ingin mengonfirmasi pesanan produk berikut:",
      "",
      "*Detail Pesanan*",
      `- No. Invoice: ${invoiceLabel}`,
      `- Produk: ${product.name}${product.condition ? ` (${product.condition})` : ""}`,
      `- Varian: ${variant}`,
      `- Jumlah: ${qty} unit`,
      `- Harga Satuan: ${rupiah(product.price)}`,
      `- Subtotal Produk: ${rupiah(total)}`,
      payLine,
      "- Biaya Pengiriman: Menunggu informasi dari Customer Service",
      `- Estimasi Total: ${rupiah(total)} + Biaya Pengiriman`,
      "",
      "*Identitas Pembeli*",
      `- Nama Lengkap: ${name.trim()}`,
      `- Nomor WhatsApp: ${phone.trim()}`,
      `- Metode Pengiriman: ${DELIVERY_METHOD}`,
      `- Alamat Pengiriman: ${shippingAddress.trim()}`,
      "",
      "Mohon informasi biaya pengiriman serta konfirmasi pesanan saya di kasir. Terima kasih!",
    ];
    return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
  })();

  const submit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError("");
    if (shippingAddress.trim().length < 5) {
      setError("Mohon isi alamat pengiriman lengkap terlebih dahulu.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await store.createOrder({
        product_id: product.id,
        qty,
        variant,
        customer_name: name.trim(),
        customer_phone: phone.trim(),
        delivery_method: DELIVERY_METHOD,
        shipping_address: shippingAddress.trim(),
        payment_method: paymentMethod,
        ...(isCicilan ? { installment_tenor: installmentTenor } : {}),
      });
      setOrder(res.order || { invoice_code: "Tercatat" });
    } catch (err) {
      setError(err.message || "Gagal membuat pesanan.");
    } finally {
      setSubmitting(false);
    }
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
              {order ? "Menunggu Konfirmasi Kasir" : "Konfirmasi Pembelian"}
            </h2>
            <p className="produk-modal__subtitle">
              {order
                ? `Invoice #${order.invoice_code} — Pesanan kamu sedang menunggu persetujuan kasir NexService. Status otomatis terupdate di menu Akun.`
                : `${product.name} · ${variant} · ${qty} unit`}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="produk-modal__close" disabled={submitting}>
            <X />
          </button>
        </div>

        {order ? (
          <div className="pdetail-done">
            <CheckCircle2 className="pdetail-done__icon" />
            <p className="pdetail-done__summary">
              Subtotal produk: <strong>{rupiah(total)}</strong> + Ongkir
            </p>
            {isCicilan && (
              <p className="pdetail-done__meta">
                Cicilan <strong>{quote.months} bulan (Bunga {quote.rate}%)</strong> · Total {rupiah(quote.totalWithInterest)} · <strong>{rupiah(quote.monthlyAmount)}/bulan</strong> (jadwal cicilan otomatis muncul di menu <strong>Akun &rarr; Jadwal Cicilan</strong> setelah disetujui kasir).
              </p>
            )}
            <p className="pdetail-done__meta">
              Atas nama {name} ({phone}) · {DELIVERY_METHOD} — {shippingAddress.trim()}
            </p>
            <p className="pdetail-done__meta">
              Biaya pengiriman akan diinformasikan langsung oleh Customer Service via WhatsApp.
            </p>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              className="pdetail-btn pdetail-btn--buy pdetail-btn--full"
              style={{ textDecoration: "none" }}
            >
              <MessageSquareText /> Selesai &amp; Lanjut ke WhatsApp
            </a>
          </div>
        ) : (
          <form onSubmit={submit} className="pdetail-order-form">
            <label className="pdetail-order-label">
              Nama Lengkap
              <input
                required
                disabled={submitting}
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
                disabled={submitting}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="pdetail-order-input"
              />
            </label>
            <label className="pdetail-order-label">
              Alamat Pengiriman Lengkap (Kurir / Kirim)
              <textarea
                required
                rows={2}
                disabled={submitting}
                value={shippingAddress}
                onChange={(e) => {
                  setShippingAddress(e.target.value);
                  setError("");
                }}
                placeholder="Jalan, nomor rumah, RT/RW, kecamatan, patokan..."
                className="pdetail-order-input"
              />
            </label>
            <div className="pdetail-order-label">
              Metode Pembayaran
              <div className="produk-chips" style={{ marginTop: "0.35rem" }}>
                {[
                  ["Transfer", "Bayar Penuh (Transfer)"],
                  ["Cicilan", "Cicilan (3 / 6 / 12 Bln)"],
                ].map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    disabled={submitting}
                    onClick={() => setPaymentMethod(val)}
                    className={`produk-chip produk-chip--bordered ${paymentMethod === val ? "produk-chip--active" : ""}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {isCicilan && (
              <div className="pdetail-order-label">
                Pilih Tenor Cicilan (Otomatis Sinkron Harga + Bunga)
                <div className="produk-chips" style={{ marginTop: "0.35rem" }}>
                  {INSTALLMENT_TENORS.map(({ months, rate }) => {
                    const qOpt = calcInstallmentQuote(total, months);
                    return (
                      <button
                        key={months}
                        type="button"
                        disabled={submitting}
                        onClick={() => setInstallmentTenor(months)}
                        className={`produk-chip produk-chip--bordered ${installmentTenor === months ? "produk-chip--active" : ""}`}
                      >
                        {months} Bln ({rate}%) · {rupiah(qOpt.monthlyAmount)}/bln
                      </button>
                    );
                  })}
                </div>
                <span className="pdetail-order-total__note">
                  Pokok {rupiah(quote.principal)} + Bunga {quote.rate}% ({rupiah(quote.interestAmount)}) = {rupiah(quote.totalWithInterest)}. Jadwal cicilan {quote.months} bulan otomatis tersinkron di menu Akun kamu setelah kasir menyetujui pesanan.
                </span>
              </div>
            )}
            <div className="pdetail-order-total pdetail-order-total--stacked">
              <div className="pdetail-order-total__row">
                <span>Subtotal Produk ({qty} unit)</span>
                <strong>{rupiah(total)}</strong>
              </div>
              {isCicilan && (
                <>
                  <div className="pdetail-order-total__row pdetail-order-total__row--sub">
                    <span>Bunga Cicilan {quote.months} Bulan ({quote.rate}%)</span>
                    <span>+ {rupiah(quote.interestAmount)}</span>
                  </div>
                  <div className="pdetail-order-total__row pdetail-order-total__row--sub">
                    <span>Angsuran per Bulan ({quote.months}×)</span>
                    <strong>{rupiah(quote.monthlyAmount)} / bulan</strong>
                  </div>
                </>
              )}
              <div className="pdetail-order-total__row pdetail-order-total__row--sub">
                <span>Biaya Pengiriman (Kurir)</span>
                <span>Diinfokan via WhatsApp</span>
              </div>
              <div className="pdetail-order-total__row pdetail-order-total__row--est">
                <span>Estimasi Total</span>
                <strong>{rupiah(isCicilan ? quote.totalWithInterest : total)} + Ongkir</strong>
              </div>
              <p className="pdetail-order-total__note">
                Total akhir belum mutlak karena biaya pengiriman ditentukan melalui layanan WhatsApp sesuai alamat Anda.
              </p>
            </div>
            {error && <p role="alert" className="booking-error">{error}</p>}
            <button type="submit" disabled={submitting} className="pdetail-btn pdetail-btn--buy pdetail-btn--full">
              {submitting ? "Memproses..." : "Buat Pesanan"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ProdukDetail({ store, user, product, onBack }) {
  const variants = Array.isArray(product.variants) && product.variants.length > 0 ? product.variants : ["Standar"];
  const stockCount = Number(product.stockCount ?? product.stock ?? 0);
  const warranty = product.warranty || "Garansi Toko";
  const desc = product.description || product.spec || "";
  const specs = Array.isArray(product.specs) && product.specs.length > 0
    ? product.specs
    : [
        ["Kategori", product.category],
        ["Kondisi", product.condition],
        ["Spesifikasi", product.spec],
      ];

  const Icon = product.category === "Laptop" ? Laptop : Smartphone;
  const thumbs = [
    { key: "front", label: "Tampak Depan", url: product.images?.front || "" },
    { key: "side", label: "Tampak Samping", url: product.images?.side || "" },
    { key: "back", label: "Tampak Belakang", url: product.images?.back || "" },
  ];

  const [variant, setVariant] = useState(variants[0]);
  const [qty, setQty] = useState(1);
  const [activeThumb, setActiveThumb] = useState(() => {
    const first = thumbs.findIndex((t) => Boolean(t.url));
    return first >= 0 ? first : 0;
  });
  const [buyOpen, setBuyOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const safeQty = stockCount > 0 ? Math.min(qty, stockCount) : 1;

  const askStock = () => {
    const text = `Halo Customer Service NexService, apakah stok ${product.name} (${variant}) sebanyak ${safeQty} unit masih tersedia?`;
    window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setNotice("Membuka WhatsApp Customer Service NexService...");
  };

  const currentThumb = thumbs[activeThumb] || thumbs[0];

  return (
    <main className="produk-main">
      <button type="button" onClick={onBack} className="pdetail-back">
        <ArrowLeft /> Kembali ke Produk
      </button>

      <section className="pdetail-card">
        <div className="pdetail-gallery">
          <div className="pdetail-main-img">
            {currentThumb.url ? (
              <img
                src={currentThumb.url}
                alt={`${product.name} - ${currentThumb.label}`}
                className="pdetail-main-img__photo"
              />
            ) : (
              <Icon className="pdetail-main-img__icon" strokeWidth={1.2} />
            )}
            <span className="pdetail-main-img__label">{currentThumb.label}</span>
          </div>
          <div className="pdetail-thumbs">
            {thumbs.map((thumb, i) => (
              <button
                key={thumb.key}
                type="button"
                onClick={() => setActiveThumb(i)}
                className={`pdetail-thumb ${activeThumb === i ? "pdetail-thumb--active" : ""}`}
                aria-label={thumb.label}
              >
                {thumb.url ? (
                  <img src={thumb.url} alt={thumb.label} className="pdetail-thumb__photo" />
                ) : (
                  <Icon className="pdetail-thumb__icon" strokeWidth={1.4} />
                )}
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
            <span>Stok: {stockCount} unit</span>
          </div>

          <div className="pdetail-price-box">
            <p className="pdetail-price">{rupiah(product.price)}</p>
            <p className="pdetail-warranty">{warranty}</p>
          </div>

          <div className="pdetail-option">
            <span className="pdetail-option__label">Varian</span>
            <div className="produk-chips">
              {variants.map((v) => (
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
                  onClick={() => setQty(Math.max(1, safeQty - 1))}
                  disabled={safeQty <= 1}
                  aria-label="Kurangi jumlah"
                >
                  <Minus />
                </button>
                <span>{safeQty}</span>
                <button
                  type="button"
                  onClick={() => setQty(Math.min(Math.max(1, stockCount), safeQty + 1))}
                  disabled={safeQty >= stockCount}
                  aria-label="Tambah jumlah"
                >
                  <Plus />
                </button>
              </div>
              <span className="pdetail-qty__note">Tersisa {stockCount} unit</span>
            </div>
          </div>

          <div className="pdetail-actions">
            <button type="button" onClick={askStock} className="pdetail-btn pdetail-btn--ask">
              <MessageSquareText /> Tanya Customer Service
            </button>
            <button
              type="button"
              disabled={stockCount === 0}
              onClick={() => setBuyOpen(true)}
              className="pdetail-btn pdetail-btn--buy"
            >
              <ShoppingBag /> {stockCount === 0 ? "Stok Habis" : "Beli Sekarang"}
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
            <span><Truck /> Pengiriman via Kurir</span>
          </div>
        </div>
      </section>

      <section className="pdetail-desc-card">
        <h2 className="pdetail-section-title">Spesifikasi Produk</h2>
        <dl className="pdetail-specs">
          {specs.map(([label, value]) => (
            <div key={label} className="pdetail-specs__row">
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>

        <h2 className="pdetail-section-title pdetail-section-title--spaced">Deskripsi Produk</h2>
        <p className="pdetail-desc">{desc}</p>
      </section>

      {buyOpen && (
        <BuyModal
          store={store}
          user={user}
          product={product}
          variant={variant}
          qty={safeQty}
          onClose={() => setBuyOpen(false)}
        />
      )}
    </main>
  );
}
