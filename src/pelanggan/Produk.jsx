import { useState } from "react";
import { Laptop, Search, Smartphone, Sparkles, Star, X } from "lucide-react";
import ProdukDetail from "./ProdukDetail.jsx";

const FILTERS = ["Semua", "Handphone", "Laptop", "Baru", "Second"];

const BUDGETS = [
  { id: "all", label: "Semua Budget", max: Infinity },
  { id: "10m", label: "Maks. Rp 10 Jt", max: 10000000 },
  { id: "15m", label: "Maks. Rp 15 Jt", max: 15000000 },
  { id: "20m", label: "Maks. Rp 20 Jt", max: 20000000 },
];

const rupiah = (n) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;

function ProductArt({ category, imageUrl, name }) {
  const Icon = category === "Laptop" ? Laptop : Smartphone;
  return (
    <div className="produk-card__thumb">
      {imageUrl ? (
        <img src={imageUrl} alt={name || "Produk"} className="produk-card__thumb-img" />
      ) : (
        <Icon className="produk-card__thumb-icon" strokeWidth={1.3} />
      )}
    </div>
  );
}

function HelpModal({ catalog, onClose, onPick }) {
  const [cat, setCat] = useState("Semua");
  const [cond, setCond] = useState("Semua");
  const [budget, setBudget] = useState("all");

  const maxPrice = BUDGETS.find((b) => b.id === budget)?.max ?? Infinity;
  const recs = catalog.filter(
    (p) =>
      (cat === "Semua" || p.category === cat) &&
      (cond === "Semua" || p.condition === cond) &&
      p.price <= maxPrice,
  );

  return (
    <div className="produk-modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="produk-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bantu-pilih-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="produk-modal__header">
          <div>
            <h2 id="bantu-pilih-title" className="produk-modal__title">
              Bingung Pilih Yang Mana?
            </h2>
            <p className="produk-modal__subtitle">
              Pilih preferensi kamu, kami carikan produk yang cocok.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="produk-modal__close">
            <X />
          </button>
        </div>

        <div className="produk-modal__groups">
          <div>
            <p className="produk-modal__label">Kategori</p>
            <div className="produk-chips">
              {["Semua", "Handphone", "Laptop"].map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setCat(item)}
                  className={`produk-chip produk-chip--bordered ${cat === item ? "produk-chip--active" : ""}`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="produk-modal__label">Kondisi</p>
            <div className="produk-chips">
              {["Semua", "Baru", "Second"].map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setCond(item)}
                  className={`produk-chip produk-chip--bordered ${cond === item ? "produk-chip--active" : ""}`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="produk-modal__label">Budget</p>
            <div className="produk-chips">
              {BUDGETS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBudget(b.id)}
                  className={`produk-chip produk-chip--bordered ${budget === b.id ? "produk-chip--active" : ""}`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="produk-modal__results">
          <p className="produk-modal__label">Rekomendasi ({recs.length})</p>
          {recs.length === 0 ? (
            <p className="produk-modal__empty">
              Belum ada produk yang cocok dengan filter ini.
            </p>
          ) : (
            <ul className="produk-modal__list">
              {recs.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="produk-modal__item"
                    onClick={() => {
                      onPick(item);
                      onClose();
                    }}
                  >
                    <div>
                      <p className="produk-modal__item-name">{item.name}</p>
                      <p className="produk-modal__item-spec">
                        {item.condition} · {item.spec}
                      </p>
                    </div>
                    <strong className="produk-modal__item-price">{rupiah(item.price)}</strong>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Produk({ store, user }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("Semua");
  const [helpOpen, setHelpOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(null);

  const catalog = (store?.products || [])
    .filter((p) => p.show_in_storefront && ["HP", "Laptop"].includes(p.category))
    .map((p) => ({
      ...p,
      category: p.storefrontCategory || (p.category === "HP" ? "Handphone" : p.category),
    }));

  const selected = selectedId ? catalog.find((p) => p.id === selectedId) : null;

  if (selected) {
    return (
      <ProdukDetail
        store={store}
        user={user}
        product={selected}
        onBack={() => {
          setSelectedId(null);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
    );
  }

  const q = query.trim().toLowerCase();
  const shown = catalog.filter((p) => {
    const matchFilter =
      filter === "Semua" || p.category === filter || p.condition === filter;
    const matchQuery =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.spec.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q);
    return matchFilter && matchQuery;
  });

  return (
    <main className="produk-main">
      <h1 className="produk-title">Cari Electronic</h1>

      <div className="produk-toolbar">
        <form
          className="produk-search"
          onSubmit={(e) => e.preventDefault()}
        >
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari HP atau Laptop..."
            aria-label="Cari HP atau Laptop"
            className="produk-search__input"
          />
          <button
            type="submit"
            aria-label="Cari produk"
            className="produk-search__btn"
          >
            <Search />
          </button>
        </form>

        <button
          type="button"
          onClick={() => setHelpOpen(true)}
          className="produk-help-btn"
        >
          <Sparkles className="produk-help-btn__icon" />
          Bingung Pilih Yang Mana?
        </button>
      </div>

      <div className="produk-chips">
        {FILTERS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setFilter(item)}
            className={`produk-chip ${filter === item ? "produk-chip--active" : ""}`}
          >
            {item}
          </button>
        ))}
      </div>

      <section className="produk-grid" aria-label="Daftar produk">
        {shown.map((item) => (
          <button
            key={item.id}
            type="button"
            className="produk-card produk-card--btn"
            onClick={() => {
              setSelectedId(item.id);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            <ProductArt category={item.category} imageUrl={item.image_url} name={item.name} />

            <div className="produk-card__body">
              <div className="produk-card__badges">
                <span className="produk-badge produk-badge--cond">
                  {item.condition}
                </span>
                <span
                  className={`produk-badge produk-badge--${item.stockTone}`}
                >
                  {item.stockLabel}
                </span>
              </div>

              <h2 className="produk-card__name">{item.name}</h2>
              <p className="produk-card__spec">{item.spec}</p>

              <div className="produk-card__footer">
                <p className="produk-card__price">{rupiah(item.price)}</p>
                <p className="produk-card__meta">
                  <Star className="produk-card__star" />
                  <span>{item.rating}</span>
                  <span>·</span>
                  <span>{item.sold} Terjual</span>
                </p>
              </div>
            </div>
          </button>
        ))}
      </section>

      {shown.length === 0 && (
        <p className="produk-empty">
          {store?.loading
            ? "Memuat katalog produk..."
            : catalog.length === 0
              ? "Belum ada produk tersedia saat ini."
              : "Produk tidak ditemukan."}
        </p>
      )}

      {helpOpen && (
        <HelpModal
          catalog={catalog}
          onClose={() => setHelpOpen(false)}
          onPick={(item) => {
            setSelectedId(item.id);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      )}
    </main>
  );
}
