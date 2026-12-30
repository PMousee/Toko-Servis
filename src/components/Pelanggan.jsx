import { useEffect, useRef, useState } from "react";
import { Menu, RefreshCw, X } from "lucide-react";
import { apiRequest } from "../lib/api/client.js";
import { STATUS_LABELS } from "../lib/api/mappers.js";

const DATE_FMT = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });
const rupiah = (n) => `RP ${Number(n || 0).toLocaleString("id-ID")}`;

function CustomerHistoryModal({ customer, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);

  return (
    <dialog ref={ref} onClose={onClose} aria-label={`Histori ${customer.full_name}`} className="modal-dialog modal-dialog--wide">
      <div className="modal-form">
        <div className="modal-form__header">
          <div>
            <h2 className="modal-form__title">{customer.full_name || "Pelanggan"}</h2>
            <p className="modal-form__note">
              {customer.email} · {customer.phone || "Belum ada no. HP"}
            </p>
            <p className="modal-form__hint">
              Alamat: {customer.address ? `${customer.address}, ` : ""}{customer.city || "Bandung"}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="modal-form__close">
            <X />
          </button>
        </div>

        <div className="modal-divider" />
        <p className="kasir-cart__section-label">Riwayat Pembelian ({customer.salesCount})</p>
        {customer.recentSales?.length ? (
          <ul className="return-list">
            {customer.recentSales.map((s) => (
              <li key={s.id} className="return-list__row">
                <div>
                  <strong>{s.invoice_code}</strong> · {s.items || "Pembelian Produk"}
                  <p className="modal-form__hint">
                    {DATE_FMT.format(new Date(s.created_at))} · {s.payment_method}
                  </p>
                </div>
                <strong>{rupiah(s.total_amount)}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="modal-form__hint">Belum ada transaksi pembelian.</p>
        )}

        <div className="modal-divider" />
        <p className="kasir-cart__section-label">Riwayat Servis ({customer.serviceCount})</p>
        {customer.recentServices?.length ? (
          <ul className="return-list">
            {customer.recentServices.map((t) => (
              <li key={t.id} className="return-list__row">
                <div>
                  <strong>{t.code}</strong> · {t.unit_name} ({t.complaint})
                  <p className="modal-form__hint">
                    {DATE_FMT.format(new Date(t.created_at))} · {STATUS_LABELS[t.status] || t.status}
                  </p>
                </div>
                <strong>{t.cost > 0 ? rupiah(t.cost) : "-"}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="modal-form__hint">Belum ada riwayat servis.</p>
        )}

        <div className="modal-divider" />
        <p className="kasir-cart__section-label">Riwayat Klaim Garansi ({customer.claimCount})</p>
        {customer.recentClaims?.length ? (
          <ul className="return-list">
            {customer.recentClaims.map((cl) => (
              <li key={cl.id} className="return-list__row">
                <div>
                  <strong>{cl.claim_code}</strong> · {cl.item_name} ({cl.reference_code})
                  <p className="modal-form__hint">{DATE_FMT.format(new Date(cl.created_at))}</p>
                </div>
                <strong>{cl.status}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="modal-form__hint">Belum ada klaim garansi.</p>
        )}
      </div>
    </dialog>
  );
}

export default function Pelanggan({ onMenuClick, liveTick = 0 }) {
  const [customers, setCustomers] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);

  const loadCustomers = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiRequest("/api/customers");
      setCustomers(res.customers || []);
    } catch (err) {
      setError(err.message || "Gagal memuat data pelanggan.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    apiRequest("/api/customers")
      .then((res) => {
        if (active) setCustomers(res.customers || []);
      })
      .catch((err) => {
        if (active) setError(err.message || "Gagal memuat data pelanggan.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [liveTick]);

  const q = query.trim().toLowerCase();
  const shown = customers.filter((c) =>
    `${c.full_name} ${c.email} ${c.phone} ${c.address} ${c.city}`.toLowerCase().includes(q),
  );

  return (
    <div className="page-container">
      <header className="page-header">
        <button type="button" onClick={onMenuClick} aria-label="Buka menu" className="menu-btn">
          <Menu />
        </button>
        <div className="page-header__title-wrap">
          <h1 className="page-title">PELANGGAN</h1>
          <p className="page-subtitle">{customers.length} Pelanggan Terdaftar &amp; Histori Transaksi</p>
        </div>
        <button type="button" onClick={loadCustomers} disabled={loading} className="page-action-btn">
          <RefreshCw /> Muat Ulang
        </button>
      </header>

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Cari Nama, Email, No. HP, atau Alamat"
        aria-label="Cari pelanggan"
        className="search-input"
      />

      {error && <p role="alert" className="modal-form__error">{error}</p>}

      <ul className="stock-list">
        {shown.map((c) => (
          <li key={c.id} className="stock-item">
            <div>
              <p className="stock-item__name">{c.full_name || "Pelanggan"}</p>
              <p className="stock-item__meta">
                {c.email} · {c.phone || "Belum isi HP"} · {c.address ? `${c.address}, ` : ""}{c.city || "Bandung"}
              </p>
              <div className="stock-item__actions">
                <button type="button" onClick={() => setSelected(c)} className="btn-outline-sm">
                  Lihat Histori ({c.salesCount + c.serviceCount})
                </button>
              </div>
              <p className="stock-item__price">
                Total Transaksi: {rupiah(c.totalSpent)} · Daftar {DATE_FMT.format(new Date(c.created_at))}
              </p>
            </div>
            <p className="stock-item__qty stock-item__qty--ok">
              <span>{c.salesCount + c.serviceCount}</span>
              {c.salesCount} Beli · {c.serviceCount} Servis
            </p>
          </li>
        ))}
        {shown.length === 0 && (
          <li className="stock-empty">
            {loading
              ? "Memuat daftar pelanggan..."
              : customers.length === 0
                ? "Belum ada pelanggan terdaftar."
                : "Pelanggan tidak ditemukan."}
          </li>
        )}
      </ul>

      {selected && <CustomerHistoryModal customer={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
