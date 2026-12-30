import { useState } from "react";
import { Laptop, LogOut, Smartphone, X } from "lucide-react";
import { apiRequest } from "../lib/api/client.js";

const rupiah = (n) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;
const DUE_FMT = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });

const CLAIM_LABELS = {
  diajukan: ["Diajukan", "approval"],
  diproses: ["Diproses", "approval"],
  disetujui: ["Disetujui", "done"],
  selesai: ["Selesai", "done"],
  ditolak: ["Ditolak", "warranty"],
};

function ClaimModal({ defaultRef = "", defaultType = "Servis", defaultItem = "", eligibleItems = [], onClose, onSubmit }) {
  const [sourceType, setSourceType] = useState(defaultType);
  const [referenceCode, setReferenceCode] = useState(defaultRef);
  const [itemName, setItemName] = useState(defaultItem);
  const [issue, setIssue] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleQuickSelect = (value) => {
    if (!value) return;
    const found = eligibleItems.find((item) => item.key === value);
    if (!found) return;
    setSourceType(found.sourceType);
    setReferenceCode(found.code);
    setItemName(found.itemName);
    setError("");
  };

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError("");
    setSaving(true);
    try {
      await onSubmit({
        source_type: sourceType,
        reference_code: referenceCode.trim(),
        item_name: itemName.trim(),
        issue: issue.trim(),
      });
      onClose();
    } catch (err) {
      setError(err.message || "Gagal mengajukan klaim garansi.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="produk-modal-backdrop" onClick={onClose} role="presentation">
      <div className="produk-modal" role="dialog" aria-modal="true" aria-label="Ajukan Klaim Garansi" onClick={(e) => e.stopPropagation()}>
        <div className="produk-modal__header">
          <div>
            <h2 className="produk-modal__title">Ajukan Klaim Garansi</h2>
            <p className="produk-modal__subtitle">Sertakan kode invoice pembelian atau kode tiket servis Anda.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="produk-modal__close" disabled={saving}>
            <X />
          </button>
        </div>
        <form onSubmit={submit} className="pdetail-order-form">
          {eligibleItems.length > 0 && (
            <label className="pdetail-order-label">
              Pilih dari Riwayat Anda (Opsional)
              <select
                defaultValue=""
                disabled={saving}
                onChange={(e) => handleQuickSelect(e.target.value)}
                className="pdetail-order-input"
              >
                <option value="">-- Pilih transaksi / servis yang selesai --</option>
                {eligibleItems.map((it) => (
                  <option key={it.key} value={it.key}>
                    [{it.sourceType}] #{it.code} · {it.itemName}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="pdetail-order-label">
            Jenis Garansi
            <div className="produk-chips">
              {["Servis", "Produk"].map((opt) => (
                <button
                  key={opt}
                  type="button"
                  disabled={saving}
                  onClick={() => setSourceType(opt)}
                  className={`produk-chip produk-chip--bordered ${sourceType === opt ? "produk-chip--active" : ""}`}
                >
                  Garansi {opt}
                </button>
              ))}
            </div>
          </div>
          <label className="pdetail-order-label">
            Kode Tiket / Invoice
            <input required disabled={saving} value={referenceCode} onChange={(e) => setReferenceCode(e.target.value)} placeholder="Contoh: SRV-2051 atau INV-1001" className="pdetail-order-input" />
          </label>
          <label className="pdetail-order-label">
            Nama Perangkat / Produk
            <input required disabled={saving} value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="Contoh: iPhone 15 128GB" className="pdetail-order-input" />
          </label>
          <label className="pdetail-order-label">
            Keluhan / Kendala
            <textarea required rows={3} disabled={saving} value={issue} onChange={(e) => setIssue(e.target.value)} placeholder="Jelaskan kerusakan dalam masa garansi" className="pdetail-order-input" />
          </label>
          {error && <p role="alert" className="booking-error">{error}</p>}
          <button type="submit" disabled={saving} className="pdetail-btn pdetail-btn--buy pdetail-btn--full">
            {saving ? "Mengirim..." : "Kirim Klaim Garansi"}
          </button>
        </form>
      </div>
    </div>
  );
}

function AkunDashboard({ store, user, onLogout, onTrack, onBook }) {
  const [filter, setFilter] = useState("Semua");
  const [claimModal, setClaimModal] = useState(null);
  const [editingAddr, setEditingAddr] = useState(false);
  const [address, setAddress] = useState(store?.customerSummary?.profile?.address || user.address || "");
  const [city, setCity] = useState(store?.customerSummary?.profile?.city || user.city || "Bandung");
  const [addrMsg, setAddrMsg] = useState("");
  const [savingAddr, setSavingAddr] = useState(false);

  const summary = store?.customerSummary;
  const stats = summary?.stats || { activeServices: 0, pendingApproval: 0, activeWarranties: 0, activeInstallments: 0 };
  const devices = summary?.devices || [];
  const history = summary?.history || [];
  const claims = summary?.claims || store?.warrantyClaims || [];
  const installments = summary?.installments || store?.installments || [];
  const activeInstallmentCount = installments.filter((p) => p.status === "aktif").length;

  const saveAddress = async (e) => {
    e.preventDefault();
    if (savingAddr) return;
    setSavingAddr(true);
    setAddrMsg("");
    try {
      await apiRequest("/api/auth/me", { method: "PATCH", body: { address: address.trim(), city: city.trim() || "Bandung" } });
      await store.refresh();
      setEditingAddr(false);
      setAddrMsg("Alamat berhasil diperbarui.");
    } catch (err) {
      setAddrMsg(err.message || "Gagal menyimpan alamat.");
    } finally {
      setSavingAddr(false);
    }
  };

  const initials = (user.name || "P")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

  const shownHistory = history.filter(
    (item) => filter === "Semua" || item.type === filter,
  );

  const eligibleItems = history
    .filter(
      (item) =>
        (item.type === "Servis" && (item.rawStatus === "diambil" || item.badge === "Selesai")) ||
        (item.type === "Pembelian" && item.paymentStatus === "paid"),
    )
    .map((item) => ({
      key: `${item.type}:${item.code}`,
      sourceType: item.type === "Servis" ? "Servis" : "Produk",
      code: item.code,
      itemName: item.type === "Servis" ? item.unitName || item.title.split(" — ")[0] : item.title,
    }));

  return (
    <main className="akundash-main">
      <h1 className="akundash-title">Akun &amp; Riwayat</h1>

      <div className="akundash-grid">
        <aside className="akundash-col">
          <section className="akundash-card akundash-profile">
            <div className="akundash-profile__top">
              <div className="akundash-avatar" aria-hidden="true">
                {initials}
              </div>
              <div className="akundash-profile__info">
                <div className="akundash-profile__name-row">
                  <h2 className="akundash-profile__name">{user.name || "Pelanggan"}</h2>
                  <span className="akundash-member-badge">Member</span>
                </div>
                <p className="akundash-profile__meta">
                  {user.phone || user.email} · {summary?.profile?.address ? `${summary.profile.address}, ` : ""}{summary?.profile?.city || user.city || "Bandung"}
                </p>
                <button type="button" onClick={() => setEditingAddr(!editingAddr)} className="akundash-text-btn" style={{ marginTop: "0.25rem" }}>
                  {editingAddr ? "Batal" : "Ubah Alamat"}
                </button>
              </div>
            </div>
            {editingAddr && (
              <form onSubmit={saveAddress} className="pdetail-order-form" style={{ marginTop: "0.75rem" }}>
                <input
                  value={address}
                  disabled={savingAddr}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Alamat lengkap (Jl., RT/RW, Kecamatan)"
                  className="pdetail-order-input"
                />
                <input
                  value={city}
                  disabled={savingAddr}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Kota"
                  className="pdetail-order-input"
                />
                <button type="submit" disabled={savingAddr} className="pdetail-btn pdetail-btn--buy pdetail-btn--full">
                  {savingAddr ? "Menyimpan..." : "Simpan Alamat"}
                </button>
              </form>
            )}
            {addrMsg && <p role="status" className="akundash-profile__meta" style={{ marginTop: "0.4rem" }}>{addrMsg}</p>}
            <button type="button" onClick={onLogout} className="akundash-logout">
              <LogOut /> Keluar dari Akun
            </button>
          </section>

          <div className="akundash-stats">
            <div className="akundash-card akundash-stat">
              <p className="akundash-stat__label">Servis Aktif</p>
              <p className="akundash-stat__value akundash-stat__value--blue">{stats.activeServices} Unit</p>
              <p className="akundash-stat__note">
                {stats.pendingApproval > 0 ? `${stats.pendingApproval} perlu persetujuan` : "Semua terpantau"}
              </p>
            </div>
            <div className="akundash-card akundash-stat">
              <p className="akundash-stat__label">Garansi Aktif</p>
              <p className="akundash-stat__value akundash-stat__value--green">{stats.activeWarranties} Kartu</p>
              <button
                type="button"
                onClick={() => setClaimModal({ defaultRef: "", defaultType: "Servis", defaultItem: "" })}
                className="akundash-text-btn"
              >
                + Ajukan Klaim Garansi
              </button>
            </div>
          </div>

          <section className="akundash-card akundash-devices">
            <div className="akundash-devices__head">
              <h2 className="akundash-devices__title">Perangkat Saya</h2>
              <button type="button" onClick={onBook} className="akundash-text-btn">
                + Booking
              </button>
            </div>
            <ul className="akundash-device-list">
              {devices.length === 0 ? (
                <li className="akundash-device-row">
                  <div className="akundash-device-info">
                    <span>{store?.loading ? "Memuat perangkat..." : "Belum ada perangkat tercatat."}</span>
                  </div>
                </li>
              ) : (
                devices.map(({ id, deviceType, name, note, action, target, code }) => {
                  const Icon = deviceType === "Laptop" ? Laptop : Smartphone;
                  return (
                    <li key={id} className="akundash-device-row">
                      <Icon className="akundash-device-icon" />
                      <div className="akundash-device-info">
                        <strong>{name}</strong>
                        <span>{note}</span>
                      </div>
                      <button
                        type="button"
                        onClick={target === "lacak" ? () => onTrack(code) : onBook}
                        className="akundash-text-btn"
                      >
                        {action}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </section>
        </aside>

        <section className="akundash-history">
          <div className="akundash-history__head">
            <h2 className="akundash-history__title">Riwayat Transaksi</h2>
            <div className="akundash-chips">
              {["Semua", "Servis", "Pembelian", "Jadwal Cicilan", "Klaim Garansi"].map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFilter(item)}
                  className={`akundash-chip ${filter === item ? "akundash-chip--active" : ""}`}
                >
                  {item}
                  {item === "Jadwal Cicilan" && activeInstallmentCount > 0 ? ` (${activeInstallmentCount})` : ""}
                </button>
              ))}
            </div>
          </div>

          {filter === "Jadwal Cicilan" ? (
            <ul className="akundash-history-list">
              {installments.length === 0 ? (
                <li className="akundash-card akundash-tx">
                  <p className="akundash-tx__meta">Belum ada transaksi cicilan yang tercatat.</p>
                </li>
              ) : (
                installments.map((plan) => (
                  <li key={plan.id} className="akundash-card" style={{ padding: "1rem 1.15rem", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.75rem", flexWrap: "wrap" }}>
                      <div>
                        <p className="akundash-tx__id">
                          #{plan.plan_code} · {plan.source_type} #{plan.reference_code} · Tenor {plan.tenor_months} Bulan
                          {plan.interest_rate > 0 ? ` (Bunga ${plan.interest_rate}%)` : ""}
                        </p>
                        <h3 className="akundash-tx__title">{plan.item_summary || `Cicilan #${plan.reference_code}`}</h3>
                        <p className="akundash-tx__meta">
                          Pokok {rupiah(plan.principal_amount)}
                          {plan.interest_amount > 0 ? ` + Bunga ${rupiah(plan.interest_amount)}` : ""}
                          {" "}· Total {rupiah(plan.total_amount)} · Terbayar {rupiah(plan.paid_amount)} ({plan.paid_count}/{plan.tenor_months} bln) · Sisa <strong>{rupiah(plan.remaining_amount)}</strong>
                        </p>
                      </div>
                      <span className={`akundash-badge akundash-badge--${plan.status === "lunas" ? "done" : "approval"}`}>
                        {plan.status === "lunas" ? "Lunas" : `Aktif · ${plan.paid_count}/${plan.tenor_months}`}
                      </span>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem", borderTop: "1px solid #e6edf5", paddingTop: "0.65rem" }}>
                      {(plan.schedules || []).map((sch) => (
                        <div
                          key={sch.id}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "0.5rem",
                            flexWrap: "wrap",
                            fontSize: "0.875rem",
                            padding: "0.45rem 0.65rem",
                            borderRadius: "8px",
                            background: sch.status === "lunas" ? "#f0fdf4" : "#f8fafc",
                          }}
                        >
                          <div>
                            <strong>Angsuran ke-{sch.installment_no}</strong>
                            <span style={{ color: "#64748b", marginLeft: "0.45rem" }}>
                              Jatuh tempo {DUE_FMT.format(new Date(`${sch.due_date}T00:00:00+07:00`))}
                            </span>
                            {sch.status === "lunas" && sch.payment_method && (
                              <span style={{ color: "#15803d", marginLeft: "0.45rem" }}>
                                · Dibayar via {sch.payment_method}
                              </span>
                            )}
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: "0.55rem" }}>
                            <strong>{rupiah(sch.amount)}</strong>
                            <span className={`akundash-badge akundash-badge--${sch.status === "lunas" ? "done" : "warranty"}`}>
                              {sch.status === "lunas" ? "Lunas" : "Belum Bayar"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </li>
                ))
              )}
            </ul>
          ) : filter === "Klaim Garansi" ? (
            <ul className="akundash-history-list">
              {claims.length === 0 ? (
                <li className="akundash-card akundash-tx">
                  <p className="akundash-tx__meta">Belum ada pengajuan klaim garansi.</p>
                </li>
              ) : (
                claims.map((cl) => {
                  const [label, tone] = CLAIM_LABELS[cl.status] || [cl.status, "approval"];
                  return (
                    <li key={cl.id}>
                      <div className="akundash-card akundash-tx">
                        <div className="akundash-tx__info">
                          <p className="akundash-tx__id">#{cl.claim_code} · Ref {cl.reference_code}</p>
                          <h3 className="akundash-tx__title">{cl.item_name} ({cl.source_type})</h3>
                          <p className="akundash-tx__meta">
                            {cl.issue}{cl.resolution_note ? ` · Catatan: ${cl.resolution_note}` : ""}
                          </p>
                        </div>
                        <span className={`akundash-badge akundash-badge--${tone}`}>{label}</span>
                      </div>
                    </li>
                  );
                })
              )}
            </ul>
          ) : (
            <ul className="akundash-history-list">
              {shownHistory.length === 0 ? (
                <li className="akundash-card akundash-tx">
                  <p className="akundash-tx__meta">
                    {store?.loading ? "Memuat riwayat transaksi..." : "Belum ada riwayat transaksi."}
                  </p>
                </li>
              ) : (
                shownHistory.map((item) => {
                  const inner = (
                    <>
                      <div className="akundash-tx__info">
                        <p className="akundash-tx__id">{item.id}</p>
                        <h3 className="akundash-tx__title">{item.title}</h3>
                        <p className="akundash-tx__meta">{item.meta}</p>
                      </div>
                      <span className={`akundash-badge akundash-badge--${item.tone}`}>
                        {item.badge}
                      </span>
                    </>
                  );

                  return (
                    <li key={item.id}>
                      {item.type === "Servis" ? (
                        <button
                          type="button"
                          onClick={() => onTrack(item.code)}
                          className="akundash-card akundash-tx akundash-tx--clickable"
                        >
                          {inner}
                        </button>
                      ) : (
                        <div className="akundash-card akundash-tx">{inner}</div>
                      )}
                    </li>
                  );
                })
              )}
            </ul>
          )}
        </section>
      </div>
      {claimModal && (
        <ClaimModal
          {...claimModal}
          eligibleItems={eligibleItems}
          onClose={() => setClaimModal(null)}
          onSubmit={(payload) => store.createWarrantyClaim(payload)}
        />
      )}
    </main>
  );
}

export default function Akun({ store, user, onLogout, onHome, onTrack, onBook }) {
  if (!user) return null;
  return (
    <AkunDashboard
      store={store}
      user={user}
      onLogout={onLogout}
      onTrack={onTrack}
      onBook={onBook || onHome}
    />
  );
}
