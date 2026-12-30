import { useState } from "react";
import { BellRing, Eye, EyeOff, Laptop, LogOut, ShieldCheck, Smartphone, X } from "lucide-react";
import { apiRequest } from "../lib/api/client.js";

const DEMO_OTP = "1234";
const CLAIM_LABELS = {
  diajukan: ["Diajukan", "approval"],
  diproses: ["Diproses", "approval"],
  disetujui: ["Disetujui", "done"],
  selesai: ["Selesai", "done"],
  ditolak: ["Ditolak", "warranty"],
};

function ClaimModal({ defaultRef = "", defaultType = "Servis", defaultItem = "", onClose, onSubmit }) {
  const [sourceType, setSourceType] = useState(defaultType);
  const [referenceCode, setReferenceCode] = useState(defaultRef);
  const [itemName, setItemName] = useState(defaultItem);
  const [issue, setIssue] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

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
  const stats = summary?.stats || { activeServices: 0, pendingApproval: 0, activeWarranties: 0 };
  const devices = summary?.devices || [];
  const history = summary?.history || [];
  const claims = summary?.claims || store?.warrantyClaims || [];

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
              {["Semua", "Servis", "Pembelian", "Klaim Garansi"].map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFilter(item)}
                  className={`akundash-chip ${filter === item ? "akundash-chip--active" : ""}`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          {filter === "Klaim Garansi" ? (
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
          onClose={() => setClaimModal(null)}
          onSubmit={(payload) => store.createWarrantyClaim(payload)}
        />
      )}
    </main>
  );
}

export default function Akun({ store, user, onAuth, onLogout, onHome, onTrack, onBook }) {
  const [mode, setMode] = useState("masuk");
  const [usePassword, setUsePassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", password: "" });
  const [otp, setOtp] = useState(null);
  const [message, setMessage] = useState("");

  if (user) {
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

  const withPassword = mode === "masuk" && usePassword;
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = (e) => {
    e.preventDefault();
    if (otp !== null && otp !== DEMO_OTP) return setMessage("Kode OTP salah.");
    const step = otp !== null ? "otp" : withPassword ? "password" : "cek";
    const error = onAuth?.(mode, step, form);
    setMessage(error || "");
    if (!error && step === "cek") setOtp("");
  };

  return (
    <div className="akun-grid">
      <section className="akun-info">
        <div>
          <h1 className="akun-info__title">Satu akun untuk semua gadget Anda</h1>
          <p className="akun-info__desc">Masuk dengan nomor WhatsApp untuk memantau servis aktif, kartu garansi digital, dan riwayat pembelian di NexService.</p>
        </div>
        {[[ShieldCheck, "Kartu Garansi Tersimpan", "Klaim garansi toko & servis 30 hari lebih cepat tanpa simpan struk kertas."], [BellRing, "Setujui Biaya dari Mana Saja", "Lihat foto kondisi unit dan rincian biaya final langsung dari akun Anda."]].map(([Icon, title, text]) => (
          <div key={title} className="akun-box akun-feature">
            <span className="akun-feature__icon"><Icon /></span>
            <div>
              <h2 className="akun-feature__title">{title}</h2>
              <p className="akun-feature__text">{text}</p>
            </div>
          </div>
        ))}
        <div className="akun-box akun-track-box">
          <div>
            <h2 className="akun-feature__title">Mau cek servis tanpa login?</h2>
            <p className="akun-feature__text">Gunakan kode tiket servis atau nomor HP terdaftar.</p>
          </div>
          <button type="button" onClick={onTrack} className="akun-track-box__btn">Lacak Servis</button>
        </div>
      </section>

      <section className="akun-box akun-card">
        <div className="akun-tabs">
          {[["masuk", "Masuk"], ["daftar", "Daftar"]].map(([id, label]) => (
            <button key={id} type="button" aria-pressed={mode === id} onClick={() => { setMode(id); setOtp(null); setMessage(""); }} className={`akun-tab ${mode === id ? "akun-tab--active" : ""}`}>{label}</button>
          ))}
        </div>
        <form onSubmit={submit} className="akun-form">
          {otp === null ? (
            <>
              {mode === "daftar" && <label>Nama Lengkap<input value={form.name} onChange={set("name")} required placeholder="Contoh: Dimas Pratama" className="akun-field" /></label>}
              <label>Nomor WhatsApp<input type="tel" value={form.phone} onChange={set("phone")} required pattern="0[0-9]{8,13}" title="Contoh: 081234567890" placeholder="0812xxxxxxxx" className="akun-field" /></label>
              {mode === "masuk" && (
                <div className="akun-row">
                  <span>{usePassword ? "Masuk dengan kata sandi" : "Verifikasi cepat via WhatsApp"}</span>
                  <button type="button" onClick={() => { setUsePassword(!usePassword); setMessage(""); }} className="akun-link">{usePassword ? "Pakai OTP WhatsApp" : "Pakai Kata Sandi"}</button>
                </div>
              )}
              {withPassword && (
                <div>
                  <div className="akun-row">
                    <label htmlFor="sandi">Kata Sandi</label>
                    <button type="button" onClick={() => setMessage("Reset sandi belum tersambung.")} className="akun-link">Lupa sandi?</button>
                  </div>
                  <div className="akun-password-wrap">
                    <input id="sandi" type={showPassword ? "text" : "password"} value={form.password} onChange={set("password")} required minLength={6} placeholder="Minimal 6 karakter" className="akun-field akun-field--password" />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label="Tampilkan kata sandi" className="akun-password-toggle">
                      {showPassword ? <EyeOff /> : <Eye />}
                    </button>
                  </div>
                </div>
              )}
              <button className="akun-primary-btn">{mode === "daftar" ? "Daftar & Kirim OTP" : withPassword ? "Masuk Sekarang" : "Kirim Kode OTP ke WhatsApp"}</button>
            </>
          ) : (
            <>
              <h2 className="akun-otp-title">Masukkan Kode OTP</h2>
              <p className="akun-otp-desc">Untuk {form.phone}. Mode contoh: kodenya {DEMO_OTP}.</p>
              <input value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" required autoFocus aria-label="Kode OTP" className="akun-field akun-field--otp" />
              <button type="button" onClick={() => { setOtp(null); setMessage(""); }} className="akun-link akun-link--start">Ubah Nomor</button>
              <button className="akun-primary-btn">Verifikasi & Masuk</button>
            </>
          )}
          <p role="alert" className="akun-error">{message}</p>
        </form>
        {otp === null && (
          <button type="button" onClick={() => setMessage("Masuk dengan Google belum tersambung.")} className="akun-google-btn">
            <b>G</b>Masuk dengan Google
          </button>
        )}
      </section>
    </div>
  );
}
