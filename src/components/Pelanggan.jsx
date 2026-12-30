import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Eye, EyeOff, Menu, MessageSquareText, RefreshCw, Trash2, UserPlus, X } from "lucide-react";
import { apiRequest } from "../lib/api/client.js";
import { STATUS_LABELS } from "../lib/api/mappers.js";

const DATE_FMT = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });
const rupiah = (n) => `RP ${Number(n || 0).toLocaleString("id-ID")}`;

function toWaPhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
}

function CreateAccountModal({ customer, onClose, onCreated }) {
  const ref = useRef(null);
  const [fullName, setFullName] = useState(customer?.full_name || "");
  const [phone, setPhone] = useState(customer?.phone || "");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("nex123456");
  const [showPass, setShowPass] = useState(true);
  const [address, setAddress] = useState(customer?.address || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState(null);

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);

  const ticketCodes = (customer?.recentServices || []).map((s) => s.code).filter(Boolean);

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError("");
    setSaving(true);
    try {
      const res = await apiRequest("/api/customers", {
        method: "POST",
        body: {
          full_name: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          password,
          address: address.trim(),
          city: customer?.city || "Bandung",
          ticket_ids: customer?.ticketIds || [],
        },
      });
      setCreated({
        ...res.customer,
        password,
        message: res.message,
      });
      await onCreated?.();
    } catch (err) {
      setError(err.message || "Gagal membuatkan akun pelanggan.");
    } finally {
      setSaving(false);
    }
  };

  const openWaCredentials = () => {
    if (!created) return;
    const appUrl = typeof window !== "undefined" ? window.location.origin : "https://nexservice-id.vercel.app";
    const codes = Array.isArray(created.ticket_codes) && created.ticket_codes.length > 0
      ? created.ticket_codes
      : ticketCodes;
    const lines = [
      `Halo ${created.full_name}, akun aplikasi NexService Anda sudah siap agar bisa melacak progres servis secara langsung:`,
      "",
      `Link Aplikasi: ${appUrl}`,
      `Email: ${created.email}`,
      `Kata Sandi Awal: ${created.password}`,
      ...(codes.length > 0 ? [`Tiket Servis Terintegrasi: ${codes.join(", ")}`] : []),
      "",
      "Silakan masuk menggunakan email & kata sandi di atas (Anda dapat mengubah sandi kapan saja lewat menu Lupa Kata Sandi).",
    ];
    const msg = lines.join("\n");
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(msg).catch(() => {});
    }
    const wa = toWaPhone(created.phone);
    if (wa) {
      window.open(`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <dialog ref={ref} onClose={onClose} aria-label="Buatkan Akun Pelanggan" className="modal-dialog modal-dialog--wide">
      <div className="modal-form">
        <div className="modal-form__header">
          <div>
            <h2 className="modal-form__title">
              {created ? "Akun Pelanggan Terintegrasi" : "Buatkan Akun Pelanggan"}
            </h2>
            <p className="modal-form__note">
              {created
                ? created.message
                : "Servis offline pelanggan ini akan otomatis tersambung ke akun barunya untuk pelacakan di aplikasi."}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="modal-form__close" disabled={saving}>
            <X />
          </button>
        </div>

        {created ? (
          <div className="customer-account-box">
            <p className="customer-account-box__ok">
              <CheckCircle2 size={18} /> Akun berhasil dibuat &amp; siap digunakan login
            </p>
            <dl className="service-dialog__dl service-dialog__dl--compact">
              <div className="service-dialog__dl-row service-dialog__dl-row--wide">
                <dt className="service-dialog__dt">Nama</dt>
                <dd className="service-dialog__dd">{created.full_name}</dd>
              </div>
              <div className="service-dialog__dl-row service-dialog__dl-row--wide">
                <dt className="service-dialog__dt">Email Login</dt>
                <dd className="service-dialog__dd">{created.email}</dd>
              </div>
              <div className="service-dialog__dl-row service-dialog__dl-row--wide">
                <dt className="service-dialog__dt">Kata Sandi</dt>
                <dd className="service-dialog__dd">{created.password}</dd>
              </div>
              <div className="service-dialog__dl-row service-dialog__dl-row--wide">
                <dt className="service-dialog__dt">Servis Tersambung</dt>
                <dd className="service-dialog__dd">
                  {Array.isArray(created.ticket_codes) && created.ticket_codes.length > 0
                    ? `${created.linked_services} tiket (${created.ticket_codes.join(", ")})`
                    : `${created.linked_services || 0} tiket`}
                </dd>
              </div>
            </dl>
            <div className="stock-item__actions">
              {toWaPhone(created.phone) && (
                <button type="button" onClick={openWaCredentials} className="btn-cyan">
                  <MessageSquareText size={16} /> Kirim Info Akun via WhatsApp
                </button>
              )}
              <button type="button" onClick={onClose} className="btn-outline-sm">
                Selesai
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="claim-form">
            {ticketCodes.length > 0 && (
              <p className="customer-account-box__hint">
                Tiket servis offline yang akan langsung terintegrasi: <strong>{ticketCodes.join(", ")}</strong>
              </p>
            )}
            <div className="claim-form__grid">
              <label>
                Nama Lengkap
                <input
                  required
                  disabled={saving}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="field-input field-input--solid"
                />
              </label>
              <label>
                Nomor WhatsApp
                <input
                  disabled={saving}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="field-input field-input--solid"
                />
              </label>
              <label>
                Email Pelanggan
                <input
                  type="email"
                  required
                  disabled={saving}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="pelanggan@email.com"
                  className="field-input field-input--solid"
                />
              </label>
              <label>
                Kata Sandi Awal (Min. 6 Karakter)
                <div className="customer-pass-wrap">
                  <input
                    type={showPass ? "text" : "password"}
                    required
                    minLength={6}
                    disabled={saving}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="field-input field-input--solid"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? "Sembunyikan sandi" : "Lihat sandi"}
                    className="customer-pass-toggle"
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>
            </div>
            <label>
              Alamat (Opsional)
              <input
                disabled={saving}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Alamat rumah / kantor pelanggan"
                className="field-input field-input--solid"
              />
            </label>
            {error && <p role="alert" className="modal-form__error">{error}</p>}
      {notice && <p role="status" className="service-dialog__status">{notice}</p>}
            <button type="submit" disabled={saving} className="btn-cyan">
              {saving ? "Membuat Akun & Mengintegrasikan..." : "Buatkan Akun & Integrasikan Servis"}
            </button>
          </form>
        )}
      </div>
    </dialog>
  );
}

function CustomerHistoryModal({ customer, onClose, onCreateAccount }) {
  const ref = useRef(null);

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);

  return (
    <dialog ref={ref} onClose={onClose} aria-label={`Histori ${customer.full_name}`} className="modal-dialog modal-dialog--wide">
      <div className="modal-form">
        <div className="modal-form__header">
          <div>
            <div className="customer-name-row">
              <h2 className="modal-form__title">{customer.full_name || "Pelanggan"}</h2>
              <span className={`customer-badge ${customer.hasAccount ? "customer-badge--registered" : "customer-badge--offline"}`}>
                {customer.hasAccount ? "Punya Akun" : "Belum Punya Akun"}
              </span>
            </div>
            <p className="modal-form__note">
              {customer.hasAccount ? customer.email : "Pelanggan datang ke toko (offline)"} · {customer.phone || "Belum ada no. HP"}
            </p>
            <p className="modal-form__hint">
              Alamat: {customer.address ? `${customer.address}, ` : ""}{customer.city || "Bandung"}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="modal-form__close">
            <X />
          </button>
        </div>

        {!customer.hasAccount && (
          <div className="customer-account-box">
            <p className="modal-form__hint">
              Pelanggan ini belum memiliki akun aplikasi. Buatkan akun agar seluruh riwayat servisnya langsung terintegrasi dan bisa dilacak dari HP pelanggan.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onCreateAccount(customer);
              }}
              className="btn-cyan"
            >
              <UserPlus size={16} /> Buatkan Akun Sekarang
            </button>
          </div>
        )}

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
                    {DATE_FMT.format(new Date(t.created_at))} · {STATUS_LABELS[t.status] || t.status} · {t.channel === "online" ? "Booking Online" : "Datang ke Toko"}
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

export default function Pelanggan({
  onMenuClick,
  canDelete = false,
  liveTick = 0,
  prefillAccountCustomer = null,
  onClearPrefill,
  onAccountCreated,
}) {
  const [customers, setCustomers] = useState([]);
  const [query, setQuery] = useState("");
  const [accountFilter, setAccountFilter] = useState("all"); // "all" | "registered" | "offline"
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [creatingFor, setCreatingFor] = useState(null);

  const activeCreateTarget = creatingFor || prefillAccountCustomer;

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

  const registeredCount = customers.filter((c) => c.hasAccount).length;
  const offlineCount = customers.filter((c) => !c.hasAccount).length;

  const q = query.trim().toLowerCase();
  const shown = customers.filter((c) => {
    if (accountFilter === "registered" && !c.hasAccount) return false;
    if (accountFilter === "offline" && c.hasAccount) return false;
    return `${c.full_name} ${c.email} ${c.phone} ${c.address} ${c.city}`.toLowerCase().includes(q);
  });

  const handleCloseCreate = () => {
    setCreatingFor(null);
    onClearPrefill?.();
  };

  const handleDeleteCustomer = async (c) => {
    if (!canDelete || deletingId) return;
    const label = c.full_name || c.email || c.phone || "pelanggan ini";
    const confirmed = window.confirm(
      `Hapus permanen data pelanggan "${label}" beserta seluruh riwayat servis, transaksi, cicilan, dan klaim garansinya?`,
    );
    if (!confirmed) return;
    setDeletingId(c.id);
    setError("");
    setNotice("");
    try {
      const res = await apiRequest("/api/customers", {
        method: "DELETE",
        body: { id: c.id, phone: c.phone || "", full_name: c.full_name || "" },
      });
      setNotice(res?.message || `Data pelanggan ${label} berhasil dihapus.`);
      setCustomers((prev) => prev.filter((item) => item.id !== c.id));
      await onAccountCreated?.();
    } catch (err) {
      setError(err.message || "Gagal menghapus data pelanggan.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="page-container">
      <header className="page-header">
        <button type="button" onClick={onMenuClick} aria-label="Buka menu" className="menu-btn">
          <Menu />
        </button>
        <div className="page-header__title-wrap">
          <h1 className="page-title">PELANGGAN</h1>
          <p className="page-subtitle">
            {customers.length} Pelanggan ({registeredCount} Punya Akun · {offlineCount} Belum Punya Akun)
          </p>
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

      <div className="chip-row">
        {[
          ["all", `Semua (${customers.length})`],
          ["registered", `Punya Akun (${registeredCount})`],
          ["offline", `Belum Punya Akun (${offlineCount})`],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setAccountFilter(id)}
            className={`chip-btn ${accountFilter === id ? "chip-btn--active" : ""}`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="modal-form__error">{error}</p>}
      {notice && <p role="status" className="service-dialog__status">{notice}</p>}

      <ul className="stock-list">
        {shown.map((c) => (
          <li key={c.id} className="stock-item">
            <div>
              <div className="customer-name-row">
                <p className="stock-item__name">{c.full_name || "Pelanggan"}</p>
                <span className={`customer-badge ${c.hasAccount ? "customer-badge--registered" : "customer-badge--offline"}`}>
                  {c.hasAccount ? "Punya Akun" : "Belum Punya Akun"}
                </span>
              </div>
              <p className="stock-item__meta">
                {c.hasAccount ? c.email : "Belum punya akun aplikasi"} · {c.phone || "Belum isi HP"} · {c.address ? `${c.address}, ` : ""}{c.city || "Bandung"}
              </p>
              <div className="stock-item__actions">
                <button type="button" onClick={() => setSelected(c)} className="btn-outline-sm">
                  Lihat Histori ({c.salesCount + c.serviceCount})
                </button>
                {!c.hasAccount && (
                  <button
                    type="button"
                    onClick={() => setCreatingFor(c)}
                    className="btn-outline-sm btn-outline-sm--accent"
                  >
                    <UserPlus size={14} /> Buatkan Akun
                  </button>
                )}
                {canDelete && (
                  <button
                    type="button"
                    disabled={deletingId === c.id}
                    onClick={() => handleDeleteCustomer(c)}
                    className="btn-outline-sm"
                    style={{ color: "#dc2626", borderColor: "rgba(220,38,38,0.35)" }}
                  >
                    <Trash2 size={14} /> {deletingId === c.id ? "Menghapus..." : "Hapus"}
                  </button>
                )}
              </div>
              <p className="stock-item__price">
                Total Transaksi: {rupiah(c.totalSpent)} · {c.hasAccount ? "Daftar" : "Masuk"} {DATE_FMT.format(new Date(c.created_at))}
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

      {selected && (
        <CustomerHistoryModal
          customer={selected}
          onClose={() => setSelected(null)}
          onCreateAccount={(c) => setCreatingFor(c)}
        />
      )}

      {activeCreateTarget && (
        <CreateAccountModal
          key={activeCreateTarget.id || activeCreateTarget.phone || activeCreateTarget.full_name}
          customer={activeCreateTarget}
          onClose={handleCloseCreate}
          onCreated={async () => {
            await loadCustomers();
            await onAccountCreated?.();
          }}
        />
      )}
    </div>
  );
}
