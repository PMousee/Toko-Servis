import { useState } from "react";
import { Menu, Minus, Plus } from "lucide-react";
import Card from "./Card.jsx";
import { categories, payMethods } from "../data.js";

const rupiah = (n) => `RP ${n.toLocaleString("id-ID")}`;
const chip = (active) => `chip-btn ${active ? "chip-btn--active" : ""}`;

export default function Kasir({ store, onMenuClick }) {
  const { products, addSale } = store;
  const find = (id) => products.find((p) => p.id === Number(id));
  const [cart, setCart] = useState({}); // { idProduk: jumlah }
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Semua");
  const [method, setMethod] = useState("Tunai");
  const [received, setReceived] = useState("");
  const [message, setMessage] = useState("");
  const [paying, setPaying] = useState(false);

  const shown = products.filter(
    (p) =>
      (category === "Semua" || p.category === category) &&
      p.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const lines = Object.entries(cart)
    .filter(([id]) => find(id) && find(id).stock > 0)
    .map(([id, qty]) => ({ ...find(id), qty: Math.min(qty, find(id).stock) }));
  const total = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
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

  const pay = async () => {
    if (paying || total === 0 || paid < total) return;
    setPaying(true);
    setMessage("");
    try {
      const res = await addSale(lines, method, method === "Tunai" ? received : null);
      setMessage(res?.message || `Pembayaran ${method} tercatat. Kembalian ${rupiah(paid - total)}.`);
      setCart({});
      setReceived("");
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
        <div>
          <h1 className="page-title">KASIR</h1>
          <p className="page-subtitle">Ketuk Produk Untuk Menambahkan Ke Keranjang</p>
        </div>
      </header>

      <div className="kasir-layout">
        <div className="kasir-catalog">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari Nama Produk"
            aria-label="Cari nama produk"
            className="search-input"
          />
          <div className="chip-row">
            {categories.map((c) => (
              <button key={c} type="button" onClick={() => setCategory(c)} className={chip(category === c)}>
                {c}
              </button>
            ))}
          </div>
          <div className="kasir-grid">
            {shown.map((p) => {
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
          {shown.length === 0 && (
            <p className="kasir-empty">
              {store.loading
                ? "Memuat produk..."
                : products.length === 0
                  ? "Belum ada produk. Tambahkan barang terlebih dahulu di menu Stock."
                  : "Produk tidak ditemukan."}
            </p>
          )}
        </div>

        <Card className="kasir-cart">
          <h2 className="kasir-cart__title">Keranjang</h2>
          <ul className="kasir-cart__list">
            {lines.length === 0 && <li>Keranjang Kosong</li>}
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
          </ul>
          <p className="kasir-cart__total">
            Total <strong>{rupiah(total)}</strong>
          </p>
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
          {paid < total && <p className="kasir-cart__warning">Uang kurang {rupiah(total - paid)}.</p>}
          <button type="button" onClick={pay} disabled={paying || total === 0 || paid < total} className="kasir-cart__pay">
            {paying ? "Memproses..." : "Bayar"}
          </button>
          <p role="status" className="kasir-cart__status">{message}</p>
        </Card>
      </div>
    </div>
  );
}
