import { useEffect, useRef, useState } from "react";
import { Camera, CirclePlus, Menu, X } from "lucide-react";

const status = (qty) =>
  qty === 0
    ? ["Habis", "stock-item__qty--empty"]
    : qty <= 5
      ? ["Menipis", "stock-item__qty--low"]
      : ["Aman", "stock-item__qty--ok"];

const PHOTO_SLOTS = [
  { key: "front", label: "Depan" },
  { key: "side", label: "Samping" },
  { key: "back", label: "Belakang" },
];
const EMPTY_PHOTOS = { front: "", side: "", back: "" };
const EMPTY_FILES = { front: null, side: null, back: null };

function PhotoSlotGrid({ previews, disabled, onPick, onRemove }) {
  return (
    <div className="stock-photo-grid">
      {PHOTO_SLOTS.map(({ key, label }) => {
        const preview = previews[key];
        return (
          <div key={key} className="stock-photo-slot">
            <label className="intake-photo stock-photo-slot__box">
              {preview ? (
                <img src={preview} alt={`Foto ${label}`} />
              ) : (
                <span>
                  <Camera className="intake-photo__icon" />
                  {label}
                </span>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={disabled}
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onPick(key, file, URL.createObjectURL(file));
                  e.target.value = "";
                }}
              />
            </label>
            {preview && !disabled && (
              <button
                type="button"
                onClick={() => onRemove(key)}
                aria-label={`Hapus foto ${label}`}
                className="stock-photo-slot__remove"
              >
                <X />
              </button>
            )}
            <span className="stock-photo-slot__label">{label}</span>
          </div>
        );
      })}
    </div>
  );
}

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
        {typeof children === "function" ? children(saving) : children}
        {error && <p role="alert" className="modal-form__error">{error}</p>}
      </form>
    </dialog>
  );
}

export default function Stock({ store, canDelete = true, onMenuClick }) {
  const { products: items, uploadProductPhoto, createProduct, restockProduct, updateProduct, deleteProduct } = store;
  const [filter, setFilter] = useState("Semua");
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState(null); // { kind, item }
  const [photoFiles, setPhotoFiles] = useState(EMPTY_FILES);
  const [photoPreviews, setPhotoPreviews] = useState(EMPTY_PHOTOS);

  const shown = items.filter(
    (i) => (filter === "Semua" || status(i.stock)[0] === filter) && i.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const openModal = (next) => {
    setPhotoFiles(EMPTY_FILES);
    setPhotoPreviews({
      front: next?.item?.images?.front || "",
      side: next?.item?.images?.side || "",
      back: next?.item?.images?.back || "",
    });
    setModal(next);
  };

  const close = () => {
    setPhotoFiles(EMPTY_FILES);
    setPhotoPreviews(EMPTY_PHOTOS);
    setModal(null);
  };

  const handlePickPhoto = (slotKey, file, previewUrl) => {
    setPhotoFiles((prev) => ({ ...prev, [slotKey]: file }));
    setPhotoPreviews((prev) => {
      if (prev[slotKey]?.startsWith("blob:")) URL.revokeObjectURL(prev[slotKey]);
      return { ...prev, [slotKey]: previewUrl };
    });
  };

  const handleRemovePhoto = (slotKey) => {
    setPhotoFiles((prev) => ({ ...prev, [slotKey]: null }));
    setPhotoPreviews((prev) => {
      if (prev[slotKey]?.startsWith("blob:")) URL.revokeObjectURL(prev[slotKey]);
      return { ...prev, [slotKey]: "" };
    });
  };

  const resolveImages = async () => {
    const entries = await Promise.all(
      PHOTO_SLOTS.map(async ({ key }) => {
        if (photoFiles[key]) {
          const url = await uploadProductPhoto(photoFiles[key]);
          return [key, url];
        }
        return [key, photoPreviews[key] || ""];
      }),
    );
    return Object.fromEntries(entries);
  };

  const { kind, item } = modal ?? {};

  return (
    <div className="page-container">
      <header className="page-header">
        <button type="button" onClick={onMenuClick} aria-label="Buka menu" className="menu-btn"><Menu /></button>
        <div className="page-header__title-wrap">
          <h1 className="page-title">STOCK</h1>
          <p className="page-subtitle">{items.length} Produk, {items.filter((i) => i.stock === 0).length} Produk Habis</p>
        </div>
        <button type="button" onClick={() => openModal({ kind: "add" })} className="page-action-btn">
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
              <div className="stock-item__main">
                {i.image_url && (
                  <img src={i.image_url} alt={i.name} className="stock-item__thumb" />
                )}
                <div>
                  <p className="stock-item__name">{i.name}</p>
                  <p className="stock-item__meta">{i.category}, {i.spec}</p>
                  <div className="stock-item__actions">
                    <button type="button" onClick={() => openModal({ kind: "in", item: i })} className="btn-outline-sm">Stok Masuk</button>
                    <button type="button" onClick={() => openModal({ kind: "edit", item: i })} className="btn-outline-sm">Ubah Harga</button>
                    {canDelete && (
                      <button type="button" onClick={() => openModal({ kind: "delete", item: i })} className="btn-outline-sm btn-outline-sm--danger">Hapus</button>
                    )}
                  </div>
                  <p className="stock-item__price">
                    Harga Jual RP {i.price.toLocaleString("id-ID")}
                    {i.cost_price > 0 ? ` · Modal RP ${i.cost_price.toLocaleString("id-ID")}` : ""}
                  </p>
                </div>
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
          onSubmit={async (d) => {
            const images = await resolveImages();
            const costPrice = d.costPrice !== undefined && String(d.costPrice).trim() !== "" ? Number(d.costPrice) : undefined;
            const initialStock = d.stock !== undefined && String(d.stock).trim() !== "" ? Math.max(0, Number(d.stock)) : 0;
            return createProduct({
              name: d.name,
              category: d.type,
              spec: d.desc,
              price: Number(d.price),
              ...(costPrice !== undefined ? { cost_price: costPrice } : {}),
              stock: initialStock,
              image_url: images.front || images.side || images.back || "",
              images,
            });
          }}
        >
          {(saving) => (
            <>
              <label>Nama Barang<input name="name" required disabled={saving} placeholder="Contoh: Samsung S24" className="field-input field-input--solid" /></label>
              <label>Jenis Barang
                <select name="type" disabled={saving} className="field-input field-input--solid">{["HP", "Laptop", "Aksesoris", "Sparepart"].map((t) => <option key={t}>{t}</option>)}</select>
              </label>
              <label>Deskripsi Barang<input name="desc" required disabled={saving} placeholder="Contoh: Baru, 8/256 GB" className="field-input field-input--solid" /></label>
              <label>Harga Jual Barang<input name="price" type="number" min="1" required disabled={saving} placeholder="Contoh: 15000000" className="field-input field-input--solid" /></label>
              <label>Harga Modal / Beli (Opsional)<input name="costPrice" type="number" min="0" disabled={saving} placeholder="Kosongkan = 75% harga jual" className="field-input field-input--solid" /></label>
              <label>Stok Awal<input name="stock" type="number" min="0" step="1" defaultValue="0" disabled={saving} placeholder="Contoh: 5" className="field-input field-input--solid" /></label>
              <div>
                <p className="modal-form__note" style={{ marginBottom: "0.4rem" }}>Foto Produk (Depan, Samping, Belakang)</p>
                <PhotoSlotGrid
                  previews={photoPreviews}
                  disabled={saving}
                  onPick={handlePickPhoto}
                  onRemove={handleRemovePhoto}
                />
              </div>
              <button className="btn-cyan" disabled={saving}>{saving ? "Menyimpan..." : "Simpan"}</button>
            </>
          )}
        </Modal>
      )}
      {kind === "in" && (
        <Modal
          title="Barang Masuk"
          note={`${item.name}, Stok sekarang ${item.stock}`}
          onClose={close}
          onSubmit={(d) => restockProduct(item.id, Number(d.amount))}
        >
          {(saving) => (
            <>
              <label>Jumlah barang masuk<input name="amount" type="number" min="1" step="1" required disabled={saving} placeholder="Contoh: 7" className="field-input field-input--solid" /></label>
              <button className="btn-cyan" disabled={saving}>{saving ? "Menyimpan..." : "Simpan stok masuk"}</button>
            </>
          )}
        </Modal>
      )}
      {kind === "edit" && (
        <Modal
          title="Ubah harga dan deskripsi"
          note={item.name}
          onClose={close}
          onSubmit={async (d) => {
            const images = await resolveImages();
            const costPrice = d.costPrice !== undefined && String(d.costPrice).trim() !== "" ? Number(d.costPrice) : undefined;
            return updateProduct(item.id, {
              spec: d.desc,
              price: Number(d.price),
              ...(costPrice !== undefined ? { cost_price: costPrice } : {}),
              image_url: images.front || images.side || images.back || "",
              images,
            });
          }}
        >
          {(saving) => (
            <>
              <label>Deskripsi<input name="desc" required disabled={saving} defaultValue={item.spec} className="field-input field-input--solid" /></label>
              <label>Harga Jual<input name="price" type="number" min="1" required disabled={saving} defaultValue={item.price} className="field-input field-input--solid" /></label>
              <label>Harga Modal / Beli<input name="costPrice" type="number" min="0" disabled={saving} defaultValue={item.cost_price ?? ""} placeholder="Harga beli / HPP" className="field-input field-input--solid" /></label>
              <div>
                <p className="modal-form__note" style={{ marginBottom: "0.4rem" }}>Foto Produk (Depan, Samping, Belakang)</p>
                <PhotoSlotGrid
                  previews={photoPreviews}
                  disabled={saving}
                  onPick={handlePickPhoto}
                  onRemove={handleRemovePhoto}
                />
              </div>
              <button className="btn-cyan" disabled={saving}>{saving ? "Menyimpan..." : "Simpan"}</button>
            </>
          )}
        </Modal>
      )}
      {kind === "delete" && (
        <Modal
          title="Hapus stok barang?"
          note={item.name}
          onClose={close}
          onSubmit={() => deleteProduct(item.id)}
        >
          {(saving) => (
            <div className="modal-form__actions">
              <button className="btn-cyan" disabled={saving}>{saving ? "Menghapus..." : "Iya"}</button>
              <button type="button" onClick={close} disabled={saving} className="btn-outline">Tidak</button>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
