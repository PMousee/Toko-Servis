import { useEffect, useRef, useState } from "react";
import { Check, Menu, Minus, Plus, RotateCcw, X } from "lucide-react";
import Card from "./Card.jsx";
import { categories, payMethods } from "../data.js";

const rupiah = (n) => `RP ${Number(n || 0).toLocaleString("id-ID")}`;
const chip = (active) => `chip-btn ${active ? "chip-btn--active" : ""}`;
const DATE_FMT = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const PAYLATER_PROVIDERS = ["SPayLater", "Yup", "Kredivo", "Akulaku", "Home Credit", "Cicilan EDC 0%"];

function buildPaymentNote(method, provider, refText) {
  const ref = String(refText || "").trim();
  if (method === "Cicilan") {
    const prov = provider || PAYLATER_PROVIDERS[0];
    return ref ? `${prov} · Ref ${ref}` : prov;
  }
  if (method === "Kartu Kredit") {
    return ref ? `EDC Ref ${ref}` : "";
  }
  return "";
}

function ReturnModal({ sales, returns, onClose, onCreateReturn }) {
  const ref = useRef(null);
  const returnedByItemId = returns.reduce((acc, r) => {
    const key = String(r.sale_item_id);
    acc[key] = (acc[key] || 0) + Number(r.qty || 0);
    return acc;
  }, {});
  const returnableSales = sales
    .map((s) => {
      const returnedQty = returnedByItemId[String(s.saleItemId)] || 0;
      return {
        ...s,
        returnedQty,
        remainingQty: Math.max(0, Number(s.qty || 0) - returnedQty),
      };
    })
    .filter((s) => s.remainingQty > 0);

  const [saleItemId, setSaleItemId] = useState(
    returnableSales[0]?.saleItemId ? String(returnableSales[0].saleItemId) : "",
  );
  const [qty, setQty] = useState("1");
  const [reason, setReason] = useState("");
  const [restock, setRestock] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);

  const selectedSale =
    returnableSales.find((s) => String(s.saleItemId) === String(saleItemId)) ||
    returnableSales[0] ||
    null;

  const submit = async (e) => {
    e.preventDefault();
    if (saving || !selectedSale) return;
    const requestedQty = Number(qty);
    if (!Number.isInteger(requestedQty) || requestedQty < 1 || requestedQty > selectedSale.remainingQty) {
      setError(`Jumlah retur melebihi sisa yang dapat diretur (maks. ${selectedSale.remainingQty} unit).`);
      return;
    }
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const res = await onCreateReturn({
        sale_item_id: Number(selectedSale.saleItemId),
        qty: requestedQty,
        reason: reason.trim(),
        restock_item: restock,
      });
      setSuccess(res?.message || "Retur barang berhasil dicatat.");
      setReason("");
      setQty("1");
    } catch (err) {
      setError(err.message || "Gagal memproses retur barang.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog ref={ref} onClose={onClose} aria-label="Retur / Pengembalian Barang" className="modal-dialog modal-dialog--wide">
      <form onSubmit={submit} className="modal-form">
        <div className="modal-form__header">
          <div>
            <h2 className="modal-form__title">Retur / Pengembalian Barang</h2>
            <p className="modal-form__note">Stok otomatis kembali &amp; refund tercatat di Laporan</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="modal-form__close" disabled={saving}>
            <X />
          </button>
        </div>

        {returnableSales.length === 0 ? (
          <p className="modal-form__hint">
            {sales.length === 0
              ? "Belum ada transaksi penjualan produk yang dapat diretur."
              : "Semua item transaksi yang tercatat sudah habis diretur."}
          </p>
        ) : (
          <>
            <label>
              Pilih Item Transaksi
              <select
                value={selectedSale ? String(selectedSale.saleItemId) : ""}
                disabled={saving}
                onChange={(e) => {
                  setSaleItemId(e.target.value);
                  setQty("1");
                  setError("");
                }}
                className="field-input field-input--solid"
              >
                {returnableSales.map((s) => (
                  <option key={s.saleItemId} value={s.saleItemId}>
                    {s.trx} · {s.name} (tersisa {s.remainingQty}/{s.qty} unit · {rupiah(s.price)})
                  </option>
                ))}
              </select>
            </label>
            <label>
              Jumlah Retur (Maks. {selectedSale?.remainingQty || 1} unit)
              <input
                type="number"
                min="1"
                max={selectedSale?.remainingQty || 1}
                required
                disabled={saving}
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="field-input field-input--solid"
              />
            </label>
            <label>
              Alasan Pengembalian
              <input
                required
                disabled={saving}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Contoh: Layar bermasalah / tukar unit / cacat pabrik"
                className="field-input field-input--solid"
              />
            </label>
            <label className="return-checkbox">
              <input
                type="checkbox"
                checked={restock}
                disabled={saving}
                onChange={(e) => setRestock(e.target.checked)}
              />
              <span>Kembalikan barang ke stok toko secara otomatis</span>
            </label>
            <button type="submit" disabled={saving} className="btn-cyan">
              {saving ? "Memproses..." : "Simpan Retur Barang"}
            </button>
          </>
        )}

        {error && <p role="alert" className="modal-form__error">{error}</p>}
        {success && <p role="status" className="service-dialog__status">{success}</p>}

        <div className="modal-divider" />
        <p className="kasir-cart__section-label">Riwayat Retur Terbaru ({returns.length})</p>
        {returns.length === 0 ? (
          <p className="modal-form__hint">Belum ada catatan pengembalian barang.</p>
        ) : (
          <ul className="return-list">
            {returns.slice(0, 8).map((r) => (
              <li key={r.id} className="return-list__row">
                <div>
                  <strong>{r.return_code}</strong> ({r.invoice_code}) · {r.product_name} ×{r.qty}
                  <p className="modal-form__hint">
                    {r.reason} · {r.restock_item ? "Stok dikembalikan" : "Tidak masuk stok"} · {DATE_FMT.format(new Date(r.created_at))}
                  </p>
                </div>
                <strong>-{rupiah(r.refund_amount)}</strong>
              </li>
            ))}
          </ul>
        )}
      </form>
    </dialog>
  );
}

export default function Kasir({
  store,
  onMenuClick,
  category: controlledCategory,
  setCategory: setControlledCategory,
  selectedServiceCodes: controlledServiceCodes,
  setSelectedServiceCodes: setControlledServiceCodes,
}) {
  const { products, services = [], sales = [], pendingOrders = [], returns = [], checkoutKasir, createReturn, resolveOrder } = store;
  const find = (id) => products.find((p) => p.id === Number(id));
  const [cart, setCart] = useState({}); // { idProduk: jumlah }
  const [query, setQuery] = useState("");
  const [localCategory, setLocalCategory] = useState("Semua");
  const [localServiceCodes, setLocalServiceCodes] = useState([]);
  const [method, setMethod] = useState("Tunai");
  const [received, setReceived] = useState("");
  const [paylaterProvider, setPaylaterProvider] = useState(PAYLATER_PROVIDERS[0]);
  const [paymentRef, setPaymentRef] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [message, setMessage] = useState("");
  const [paying, setPaying] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const [orderMethods, setOrderMethods] = useState({});
  const [orderProviders, setOrderProviders] = useState({});
  const [orderRefs, setOrderRefs] = useState({});
  const [resolvingOrderId, setResolvingOrderId] = useState(null);
  const [orderNotice, setOrderNotice] = useState("");

  const category = controlledCategory ?? localCategory;
  const setCategory = setControlledCategory ?? setLocalCategory;
  const selectedServiceCodes = controlledServiceCodes ?? localServiceCodes;
  const setSelectedServiceCodes = setControlledServiceCodes ?? setLocalServiceCodes;

  const isServiceTab = category === "Servis";
  const isOrdersTab = category === "Pesanan";
  const readyServices = services.filter((s) => s.step === 4);
  const q = query.trim().toLowerCase();

  // Tab Semua & kategori produk hanya menampilkan produk (terpisah dari servis & pesanan)
  const shownProducts = products.filter(
    (p) =>
      (category === "Semua" || p.category === category) &&
      `${p.name} ${p.spec}`.toLowerCase().includes(q),
  );

  // Tab Servis hanya menampilkan tiket servis yang sudah selesai (Siap Diambil)
  const shownServices = readyServices.filter((s) =>
    `${s.code} ${s.unit} ${s.customer} ${s.detail?.work || ""} ${s.detail?.complaint || ""}`
      .toLowerCase()
      .includes(q),
  );

  // Tab Pesanan menampilkan pembelian produk online dari pelanggan yang menunggu konfirmasi kasir
  const shownOrders = pendingOrders.filter((o) =>
    `${o.invoice_code} ${o.customer_name} ${o.customer_phone} ${o.delivery_method} ${(o.items || []).map((i) => i.name).join(" ")}`
      .toLowerCase()
      .includes(q),
  );

  const handleResolveOrder = async (order, decision) => {
    if (resolvingOrderId) return;
    setResolvingOrderId(order.id);
    setOrderNotice("");
    try {
      const chosenMethod = orderMethods[order.id] || order.payment_method || "Transfer";
      const note =
        decision === "approve"
          ? buildPaymentNote(chosenMethod, orderProviders[order.id], orderRefs[order.id])
          : "";
      const res = await resolveOrder(order.id, decision, decision === "approve" ? chosenMethod : undefined, note);
      setOrderNotice(res?.message || (decision === "approve" ? "Pesanan dikonfirmasi." : "Pesanan dibatalkan."));
    } catch (err) {
      setOrderNotice(err.message || "Gagal memproses konfirmasi pesanan.");
    } finally {
      setResolvingOrderId(null);
    }
  };

  const lines = Object.entries(cart)
    .filter(([id]) => find(id) && find(id).stock > 0)
    .map(([id, qty]) => ({ ...find(id), qty: Math.min(qty, find(id).stock) }));
  const serviceLines = selectedServiceCodes
    .map((code) => readyServices.find((s) => s.code === code))
    .filter(Boolean);

  const productTotal = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
  const serviceTotal = serviceLines.reduce((sum, s) => sum + Number(s.detail?.costNumber || 0), 0);
  const total = productTotal + serviceTotal;
  const hasItems = lines.length > 0 || serviceLines.length > 0;
  const paid = method !== "Tunai" || received === "" ? total : Number(received);

  const change = (id, delta) => {
    setMessage("");
    setCart((prev) => {
      const product = find(id);
      if (!product) return prev;
      const next = { ...prev };
      const qty = Math.min((next[id] ?? 0) + delta, product.stock);
      if (qty > 0) next[id] = qty;
      else delete next[id];
      return next;
    });
  };

  const toggleService = (code) => {
    setMessage("");
    const adding = !selectedServiceCodes.includes(code);
    if (adding && selectedServiceCodes.length === 0 && lines.length === 0) {
      const svc = readyServices.find((s) => s.code === code);
      const preferred = svc?.detail?.preferredPaymentMethod;
      if (preferred && payMethods.includes(preferred)) {
        setMethod(preferred);
      }
    }
    setSelectedServiceCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  };

  const pay = async () => {
    if (paying || !hasItems || paid < total) return;
    setPaying(true);
    setMessage("");
    try {
      const codes = serviceLines.map((s) => s.code);
      const paymentNote = buildPaymentNote(method, paylaterProvider, paymentRef);
      const res = await checkoutKasir({
        lines,
        serviceCodes: codes,
        method,
        amountReceived: method === "Tunai" ? received : null,
        customerName,
        customerPhone,
        paymentNote,
      });
      const parts = [];
      if (res?.sale?.invoice_code) parts.push(`Produk (${res.sale.invoice_code})`);
      if (codes.length > 0) parts.push(`Servis ${codes.join(", ")}`);
      const changeText = method === "Tunai" ? ` Kembalian ${rupiah(paid - total)}.` : "";
      const noteText = paymentNote ? ` (${paymentNote})` : "";
      setMessage(`Pembayaran ${method}${noteText} untuk ${parts.join(" & ")} tercatat.${changeText}`);
      setCart({});
      setSelectedServiceCodes([]);
      setReceived("");
      setPaymentRef("");
      setCustomerName("");
      setCustomerPhone("");
    } catch (err) {
      setMessage(err.message || "Gagal memproses pembayaran.");
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="page-container">
      <header className="page-header">
        <button type="button" onClick={onMenuClick} aria-label="Buka menu" className="menu-btn">
          <Menu />
        </button>
        <div className="page-header__title-wrap">
          <h1 className="page-title">KASIR</h1>
          <p className="page-subtitle">
            {isOrdersTab
              ? "Konfirmasi Atau Tolak Pembelian Produk Online Dari Pelanggan"
              : isServiceTab
                ? "Ketuk Unit Servis Siap Diambil Untuk Memproses Pembayaran"
                : "Ketuk Produk Untuk Menambahkan Ke Keranjang"}
          </p>
        </div>
        <button type="button" onClick={() => setReturnOpen(true)} className="page-action-btn">
          <RotateCcw /> Retur Barang
        </button>
      </header>

      <div className="kasir-layout">
        <div className="kasir-catalog">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isOrdersTab
                ? "Cari Kode Invoice, Produk, atau Nama Pelanggan"
                : isServiceTab
                  ? "Cari Kode Servis, Unit, atau Pelanggan"
                  : "Cari Nama Produk"
            }
            aria-label={
              isOrdersTab
                ? "Cari pesanan menunggu konfirmasi"
                : isServiceTab
                  ? "Cari tiket servis siap diambil"
                  : "Cari nama produk"
            }
            className="search-input"
          />
          <div className="chip-row">
            {categories.map((c) => (
              <button key={c} type="button" onClick={() => setCategory(c)} className={chip(category === c)}>
                {c}
              </button>
            ))}
            <span className="kasir-chip-divider" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setCategory("Servis")}
              className={`${chip(isServiceTab)} kasir-service-chip`}
            >
              <span>Servis</span>
              <span
                className={`kasir-service-chip__count ${
                  readyServices.length > 0 ? "kasir-service-chip__count--ready" : ""
                }`}
              >
                {readyServices.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setCategory("Pesanan")}
              className={`${chip(isOrdersTab)} kasir-service-chip`}
            >
              <span>Konfirmasi Produk</span>
              <span
                className={`kasir-service-chip__count ${
                  pendingOrders.length > 0 ? "kasir-service-chip__count--pending" : ""
                }`}
              >
                {pendingOrders.length}
              </span>
            </button>
          </div>

          {isOrdersTab ? (
            <>
              {orderNotice && <p role="status" className="service-dialog__status">{orderNotice}</p>}
              <div className="kasir-orders-grid">
                {shownOrders.map((o) => {
                  const busy = resolvingOrderId === o.id;
                  const activeMethod = orderMethods[o.id] || o.payment_method || "Transfer";
                  return (
                    <article key={o.id} className="kasir-order-card">
                      <div className="kasir-order-card__head">
                        <span className="kasir-product__code">#{o.invoice_code}</span>
                        <span className="kasir-order-card__time">{DATE_FMT.format(new Date(o.created_at))}</span>
                      </div>
                      <p className="kasir-product__name">
                        {(o.items || []).map((it) => `${it.name} (${it.variant}) ×${it.qty}`).join(", ")}
                      </p>
                      <p className="kasir-product__spec">
                        {o.customer_name}{o.customer_phone ? ` · ${o.customer_phone}` : ""} · {o.delivery_method}
                      </p>
                      {o.shipping_address && (
                        <p className="kasir-order-card__time">Alamat: {o.shipping_address}</p>
                      )}
                      <p className="kasir-product__price">
                        {rupiah(o.total_amount)}
                        {o.delivery_method === "Kurir / Kirim" && (
                          <span className="kasir-order-card__time"> (+ Ongkir via WA)</span>
                        )}
                      </p>
                      <label className="kasir-order-card__method">
                        <span>Metode Bayar</span>
                        <select
                          disabled={busy}
                          value={activeMethod}
                          onChange={(e) => setOrderMethods((prev) => ({ ...prev, [o.id]: e.target.value }))}
                          className="field-input field-input--solid"
                        >
                          {payMethods.map((m) => (
                            <option key={m} value={m}>{m}</option>
                          ))}
                        </select>
                      </label>
                      {activeMethod === "Cicilan" && (
                        <>
                          <label className="kasir-order-card__method">
                            <span>Penyedia PayLater / Leasing</span>
                            <select
                              disabled={busy}
                              value={orderProviders[o.id] || PAYLATER_PROVIDERS[0]}
                              onChange={(e) => setOrderProviders((prev) => ({ ...prev, [o.id]: e.target.value }))}
                              className="field-input field-input--solid"
                            >
                              {PAYLATER_PROVIDERS.map((prov) => (
                                <option key={prov} value={prov}>{prov}</option>
                              ))}
                            </select>
                          </label>
                          <label className="kasir-order-card__method">
                            <span>No. Referensi (Opsional)</span>
                            <input
                              disabled={busy}
                              value={orderRefs[o.id] || ""}
                              onChange={(e) => setOrderRefs((prev) => ({ ...prev, [o.id]: e.target.value }))}
                              placeholder="Mis. SPL-882410"
                              className="field-input field-input--solid"
                            />
                          </label>
                        </>
                      )}
                      {activeMethod === "Kartu Kredit" && (
                        <label className="kasir-order-card__method">
                          <span>No. Approval EDC (Opsional)</span>
                          <input
                            disabled={busy}
                            value={orderRefs[o.id] || ""}
                            onChange={(e) => setOrderRefs((prev) => ({ ...prev, [o.id]: e.target.value }))}
                            placeholder="Mis. EDC-441209"
                            className="field-input field-input--solid"
                          />
                        </label>
                      )}
                      <div className="kasir-order-card__actions">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleResolveOrder(o, "reject")}
                          className="kasir-order-btn kasir-order-btn--reject"
                        >
                          <X size={15} /> {busy ? "..." : "Tolak"}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleResolveOrder(o, "approve")}
                          className="kasir-order-btn kasir-order-btn--approve"
                        >
                          <Check size={15} /> {busy ? "Memproses..." : "Setujui"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
              {shownOrders.length === 0 && (
                <p className="kasir-empty">
                  {store.loading
                    ? "Memuat daftar pesanan pelanggan..."
                    : pendingOrders.length === 0
                      ? "Belum ada pesanan produk online yang menunggu konfirmasi."
                      : "Pesanan tidak ditemukan."}
                </p>
              )}
            </>
          ) : isServiceTab ? (
            <>
              <div className="kasir-grid">
                {shownServices.map((s) => {
                  const inCart = selectedServiceCodes.includes(s.code);
                  const cost = Number(s.detail?.costNumber || 0);
                  const workText = s.detail?.work && s.detail.work !== "-" ? s.detail.work : s.detail?.complaint;
                  const retDelivery = s.detail?.returnDeliveryMethod || "";
                  const prefPay = s.detail?.preferredPaymentMethod || "";
                  const isShipping =
                    retDelivery === "Antar Kurir NexService" || retDelivery === "Kirim via Ekspedisi";
                  return (
                    <button
                      key={s.code}
                      type="button"
                      disabled={paying}
                      onClick={() => toggleService(s.code)}
                      title={s.detail?.returnAddress ? `Alamat kirim: ${s.detail.returnAddress}` : undefined}
                      className={`kasir-product kasir-product--service ${inCart ? "kasir-product--selected" : ""}`}
                    >
                      <span className="kasir-product__code">{s.code}</span>
                      <span className="kasir-product__name">{s.unit}</span>
                      <span className="kasir-product__spec">
                        {s.customer}{workText ? ` · ${workText}` : ""}
                      </span>
                      {retDelivery && (
                        <span className="kasir-product__spec">
                          {retDelivery}{prefPay ? ` · ${prefPay}` : ""}{isShipping ? " (+ Ongkir WA)" : ""}
                        </span>
                      )}
                      <span className="kasir-product__price">{rupiah(cost)}</span>
                      <span
                        className={`kasir-product__stock ${
                          inCart ? "kasir-product__stock--selected" : "kasir-product__stock--ready"
                        }`}
                      >
                        {inCart ? "Di Keranjang" : "Siap Diambil"}
                      </span>
                    </button>
                  );
                })}
              </div>
              {shownServices.length === 0 && (
                <p className="kasir-empty">
                  {store.loading
                    ? "Memuat daftar servis..."
                    : readyServices.length === 0
                      ? "Belum ada unit servis yang siap diambil."
                      : "Tiket servis tidak ditemukan."}
                </p>
              )}
            </>
          ) : (
            <>
              <div className="kasir-grid">
                {shownProducts.map((p) => {
                  const left = p.stock - (cart[p.id] ?? 0);
                  const stockClass = left === 0 ? "kasir-product__stock--empty" : left <= 3 ? "kasir-product__stock--low" : "";
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={left === 0 || paying}
                      onClick={() => change(p.id, 1)}
                      className="kasir-product"
                    >
                      <span className="kasir-product__name">{p.name}</span>
                      <span className="kasir-product__spec">{p.spec}</span>
                      <span className="kasir-product__price">{rupiah(p.price)}</span>
                      <span className={`kasir-product__stock ${stockClass}`}>
                        Stock {left}
                      </span>
                    </button>
                  );
                })}
              </div>
              {shownProducts.length === 0 && (
                <p className="kasir-empty">
                  {store.loading
                    ? "Memuat produk..."
                    : products.length === 0
                      ? "Belum ada produk. Tambahkan barang terlebih dahulu di menu Stock."
                      : "Produk tidak ditemukan."}
                </p>
              )}
            </>
          )}
        </div>

        <Card className="kasir-cart">
          <h2 className="kasir-cart__title">Keranjang</h2>
          <ul className="kasir-cart__list">
            {!hasItems && <li>Keranjang Kosong</li>}

            {lines.length > 0 && serviceLines.length > 0 && (
              <li className="kasir-cart__section-label">Produk</li>
            )}
            {lines.map((l) => (
              <li key={l.id} className="kasir-cart__item">
                <span className="kasir-cart__item-info">
                  {l.name}
                  <br />
                  {rupiah(l.price * l.qty)}
                </span>
                <span className="kasir-cart__qty-controls">
                  <button type="button" disabled={paying} onClick={() => change(l.id, -1)} aria-label={`Kurangi ${l.name}`} className="kasir-qty-btn">
                    <Minus />
                  </button>
                  {l.qty}
                  <button type="button" disabled={paying || l.qty >= l.stock} onClick={() => change(l.id, 1)} aria-label={`Tambah ${l.name}`} className="kasir-qty-btn">
                    <Plus />
                  </button>
                </span>
              </li>
            ))}

            {serviceLines.length > 0 && (
              <li className="kasir-cart__section-label">Servis Siap Diambil</li>
            )}
            {serviceLines.map((s) => (
              <li key={s.code} className="kasir-cart__item">
                <span className="kasir-cart__item-info">
                  {s.code} · {s.unit}
                  <br />
                  {s.customer} · {rupiah(s.detail?.costNumber || 0)}
                  {s.detail?.returnDeliveryMethod && (
                    <>
                      <br />
                      {s.detail.returnDeliveryMethod}
                      {s.detail?.preferredPaymentMethod ? ` · ${s.detail.preferredPaymentMethod}` : ""}
                    </>
                  )}
                </span>
                <span className="kasir-cart__qty-controls">
                  <button
                    type="button"
                    disabled={paying}
                    onClick={() => toggleService(s.code)}
                    aria-label={`Hapus ${s.code} dari keranjang`}
                    className="kasir-qty-btn"
                  >
                    <X />
                  </button>
                </span>
              </li>
            ))}
          </ul>
          <p className="kasir-cart__total">
            Total <strong>{rupiah(total)}</strong>
          </p>
          {lines.length > 0 && (
            <>
              <label className="kasir-cart__received">
                Nama Pembeli (Opsional)
                <input
                  value={customerName}
                  disabled={paying}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Pelanggan Walk-in"
                  className="kasir-cart__received-input"
                />
              </label>
              <label className="kasir-cart__received">
                No. WA Pembeli (Opsional)
                <input
                  type="tel"
                  value={customerPhone}
                  disabled={paying}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="08xx (otomatis terhubung ke akun member)"
                  className="kasir-cart__received-input"
                />
              </label>
            </>
          )}
          <div>
            <h3 className="kasir-cart__method-title">Metode Bayar</h3>
            <div className="kasir-cart__methods">
              {payMethods.map((m) => (
                <button key={m} type="button" disabled={paying} onClick={() => setMethod(m)} className={chip(method === m)}>
                  {m}
                </button>
              ))}
            </div>
          </div>
          {method === "Tunai" && (
            <label className="kasir-cart__received">
              Uang Diterima
              <input
                inputMode="numeric"
                value={received}
                disabled={paying}
                onChange={(e) => setReceived(e.target.value.replace(/\D/g, ""))}
                placeholder="Kosongkan jika uang pas"
                className="kasir-cart__received-input"
              />
            </label>
          )}
          {method === "Cicilan" && (
            <>
              <label className="kasir-cart__received">
                Penyedia PayLater / Leasing
                <select
                  value={paylaterProvider}
                  disabled={paying}
                  onChange={(e) => setPaylaterProvider(e.target.value)}
                  className="kasir-cart__received-input"
                >
                  {PAYLATER_PROVIDERS.map((prov) => (
                    <option key={prov} value={prov}>{prov}</option>
                  ))}
                </select>
              </label>
              <label className="kasir-cart__received">
                No. Referensi / Approval (Opsional)
                <input
                  value={paymentRef}
                  disabled={paying}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder="Mis. SPL-882410 / YUP-110293"
                  className="kasir-cart__received-input"
                />
              </label>
              <p className="modal-form__hint">
                Cicilan ditangani penyedia pihak ketiga; dana dicairkan ke rekening bank toko (Kas Masuk Digital).
              </p>
            </>
          )}
          {method === "Kartu Kredit" && (
            <>
              <label className="kasir-cart__received">
                No. Approval EDC / Bank (Opsional)
                <input
                  value={paymentRef}
                  disabled={paying}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder="Mis. EDC-441209"
                  className="kasir-cart__received-input"
                />
              </label>
              <p className="modal-form__hint">
                Dana transaksi EDC dicairkan bank penerbit ke rekening bank toko (Kas Masuk Digital).
              </p>
            </>
          )}
          {paid < total && <p className="kasir-cart__warning">Uang kurang {rupiah(total - paid)}.</p>}
          <button type="button" onClick={pay} disabled={paying || !hasItems || paid < total} className="kasir-cart__pay">
            {paying ? "Memproses..." : "Bayar"}
          </button>
          <p role="status" className="kasir-cart__status">{message}</p>
        </Card>
      </div>
      {returnOpen && (
        <ReturnModal
          sales={sales}
          returns={returns}
          onClose={() => setReturnOpen(false)}
          onCreateReturn={createReturn}
        />
      )}
    </div>
  );
}
