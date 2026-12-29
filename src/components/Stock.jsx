import { useEffect, useRef, useState } from "react";
import { CirclePlus, Menu, X } from "lucide-react";

const status = (qty) =>
  qty === 0
    ? ["Habis", "stock-item__qty--empty"]
    : qty <= 5
      ? ["Menipis", "stock-item__qty--low"]
      : ["Aman", "stock-item__qty--ok"];

function Modal({ title, note, onClose, onSubmit, children }) {
  const ref = useRef(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError("");
    setSaving(true);
    try {
      await onSubmit(Object.fromEntries(new FormData(e.target)));
      onClose();
    } catch (err) {
      setError(err.message || "Gagal menyimpan perubahan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog ref={ref} onClose={onClose} aria-label={title} className="modal-dialog">
      <form className="modal-form" onSubmit={handleSubmit}>
        <div className="modal-form__header">
          <div>
            <h2 className="modal-form__title">{title}</h2>
            {note && <p className="modal-form__note">{note}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="modal-form__close" disabled={saving}><X /></button>
        </div>
        {children}
        {error && <p role="alert" className="modal-form__error">{error}</p>}
      </form>
    </dialog>
  );
}

export default function Stock({ store, onMenuClick }) {
  const { products: items, createProduct, restockProduct, updateProduct, deleteProduct } = store;
  const [filter, setFilter] = useState("Semua");
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState(null); // { kind, item }

  const shown = items.filter(
    (i) => (filter === "Semua" || status(i.stock)[0] === filter) && i.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const close = () => setModal(null);
  const { kind, item } = modal ?? {};

  return (
    <div className="page-container">
      <header className="page-header">
        <button type="button" onClick={onMenuClick} aria-label="Buka menu" className="menu-btn"><Menu /></button>
        <div className="page-header__title-wrap">
          <h1 className="page-title">STOCK</h1>
          <p className="page-subtitle">{items.length} Produk, {items.filter((i) => i.stock === 0).length} Produk Habis</p>
        </div>
        <button type="button" onClick={() => setModal({ kind: "add" })} className="page-action-btn">
          <CirclePlus /> Tambah Barang
        </button>
      </header>
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari Nama Produk" aria-label="Cari nama produk" className="search-input" />
      <div className="chip-row">
        {["Semua", "Menipis", "Habis"].map((f) => (
          <button key={f} type="button" onClick={() => setFilter(f)} className={`chip-btn ${filter === f ? "chip-btn--active" : ""}`}>{f}</button>
        ))}
      </div>

      <ul className="stock-list">
        {shown.map((i) => {
          const [label, colorClass] = status(i.stock);
          return (
            <li key={i.id} className="stock-item">
              <div>
                <p className="stock-item__name">{i.name}</p>
                <p className="stock-item__meta">{i.category}, {i.spec}</p>
                <div className="stock-item__actions">
                  <button type="button" onClick={() => setModal({ kind: "in", item: i })} className="btn-outline-sm">Stok Masuk</button>
                  <button type="button" onClick={() => setModal({ kind: "edit", item: i })} className="btn-outline-sm">Ubah Harga</button>
                  <button type="button" onClick={() => setModal({ kind: "delete", item: i })} className="btn-outline-sm btn-outline-sm--danger">Hapus</button>
                </div>
                <p className="stock-item__price">Harga Jual RP {i.price.toLocaleString("id-ID")}</p>
              </div>
              <p className={`stock-item__qty ${colorClass}`}><span>{i.stock}</span>{label}</p>
            </li>
          );
        })}
        {shown.length === 0 && (
          <li className="stock-empty">
            {store.loading
              ? "Memuat stok..."
              : items.length === 0
                ? "Belum ada stok barang. Klik Tambah Barang untuk menambahkan."
                : "Barang tidak ditemukan."}
          </li>
        )}
      </ul>

      {kind === "add" && (
        <Modal
          title="Tambah Barang Baru"
          onClose={close}
          onSubmit={(d) =>
            createProduct({
              name: d.name,
              category: d.type,
              spec: d.desc,
              price: Number(d.price),
              stock: 0,
            })
          }
        >
          <label>Nama Barang<input name="name" required placeholder="Contoh: Samsung S24" className="field-input field-input--solid" /></label>
          <label>Jenis Barang
            <select name="type" className="field-input field-input--solid">{["HP", "Laptop", "Aksesoris", "Sparepart"].map((t) => <option key={t}>{t}</option>)}</select>
          </label>
          <label>Deskripsi Barang<input name="desc" required placeholder="Contoh: Baru, 8/256 GB" className="field-input field-input--solid" /></label>
          <label>Harga Jual Barang<input name="price" type="number" min="1" required placeholder="Contoh: 15000000" className="field-input field-input--solid" /></label>
          <button className="btn-cyan">Simpan</button>
        </Modal>
      )}
      {kind === "in" && (
        <Modal
          title="Barang Masuk"
          note={`${item.name}, Stok sekarang ${item.stock}`}
          onClose={close}
          onSubmit={(d) => restockProduct(item.id, Number(d.amount))}
        >
          <label>Jumlah barang masuk<input name="amount" type="number" min="1" step="1" required placeholder="Contoh: 7" className="field-input field-input--solid" /></label>
          <button className="btn-cyan">Simpan stok masuk</button>
        </Modal>
      )}
      {kind === "edit" && (
        <Modal
          title="Ubah harga dan deskripsi"
          note={item.name}
          onClose={close}
          onSubmit={(d) => updateProduct(item.id, { spec: d.desc, price: Number(d.price) })}
        >
          <label>Deskripsi<input name="desc" required defaultValue={item.spec} className="field-input field-input--solid" /></label>
          <label>Harga Jual<input name="price" type="number" min="1" required defaultValue={item.price} className="field-input field-input--solid" /></label>
          <button className="btn-cyan">Simpan</button>
        </Modal>
      )}
      {kind === "delete" && (
        <Modal
          title="Hapus stok barang?"
          note={item.name}
          onClose={close}
          onSubmit={() => deleteProduct(item.id)}
        >
          <div className="modal-form__actions">
            <button className="btn-cyan">Iya</button>
            <button type="button" onClick={close} className="btn-outline">Tidak</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
