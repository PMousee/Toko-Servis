import { useEffect, useRef, useState } from "react";
import { Camera, Menu, ShieldCheck, Wrench, X } from "lucide-react";
import ServiceDetail from "./ServiceDetail.jsx";
import { complaints, serviceSteps, technicians as fallbackTechs } from "../data.js";

const CLAIM_STATUS_LABELS = {
  diajukan: "Diajukan",
  diproses: "Diproses",
  disetujui: "Disetujui",
  selesai: "Selesai",
  ditolak: "Ditolak",
};

function WarrantyClaimsModal({ claims, onClose, onCreate, onUpdate }) {
  const ref = useRef(null);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [sourceType, setSourceType] = useState("Servis");
  const [referenceCode, setReferenceCode] = useState("");
  const [itemName, setItemName] = useState("");
  const [issue, setIssue] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [noteById, setNoteById] = useState({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError("");
    setNotice("");
    setSaving(true);
    try {
      const res = await onCreate({
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        source_type: sourceType,
        reference_code: referenceCode.trim(),
        item_name: itemName.trim(),
        issue: issue.trim(),
      });
      setNotice(res?.message || "Klaim garansi berhasil dicatat.");
      setCustomerName("");
      setCustomerPhone("");
      setReferenceCode("");
      setItemName("");
      setIssue("");
    } catch (err) {
      setError(err.message || "Gagal mencatat klaim garansi.");
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (claim, status) => {
    setBusyId(claim.id);
    setError("");
    setNotice("");
    try {
      const note = noteById[claim.id] !== undefined ? noteById[claim.id] : claim.resolution_note || "";
      const res = await onUpdate(claim.id, { status, resolution_note: note });
      setNotice(res?.message || "Status klaim garansi diperbarui.");
    } catch (err) {
      setError(err.message || "Gagal memperbarui status klaim.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <dialog ref={ref} onClose={onClose} aria-label="Klaim Garansi" className="modal-dialog modal-dialog--wide">
      <div className="modal-form">
        <div className="modal-form__header">
          <div>
            <h2 className="modal-form__title">Klaim Garansi</h2>
            <p className="modal-form__note">Kelola klaim garansi produk &amp; servis 30 hari</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="modal-form__close" disabled={saving}>
            <X />
          </button>
        </div>

        <form onSubmit={submit} className="claim-form">
          <p className="kasir-cart__section-label">Catat Klaim Garansi Baru</p>
          <div className="claim-form__grid">
            <label>Nama Pelanggan<input required disabled={saving} value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Nama pelanggan" className="field-input field-input--solid" /></label>
            <label>No. WhatsApp<input disabled={saving} value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="0812xxxxxxxx" className="field-input field-input--solid" /></label>
            <label>Jenis Garansi
              <select disabled={saving} value={sourceType} onChange={(e) => setSourceType(e.target.value)} className="field-input field-input--solid">
                <option value="Servis">Garansi Servis</option>
                <option value="Produk">Garansi Produk</option>
              </select>
            </label>
            <label>Kode Tiket / Invoice<input required disabled={saving} value={referenceCode} onChange={(e) => setReferenceCode(e.target.value)} placeholder="SRV-2051 / INV-1001" className="field-input field-input--solid" /></label>
          </div>
          <label>Nama Unit / Produk<input required disabled={saving} value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="Contoh: iPhone 15 / Asus VivoBook" className="field-input field-input--solid" /></label>
          <label>Keluhan Klaim<input required disabled={saving} value={issue} onChange={(e) => setIssue(e.target.value)} placeholder="Jelaskan kendala dalam masa garansi" className="field-input field-input--solid" /></label>
          <button type="submit" disabled={saving} className="btn-cyan">
            {saving ? "Menyimpan..." : "Simpan Klaim Garansi"}
          </button>
        </form>

        {error && <p role="alert" className="modal-form__error">{error}</p>}
        {notice && <p role="status" className="service-dialog__status">{notice}</p>}

        <div className="modal-divider" />
        <p className="kasir-cart__section-label">Daftar Klaim Garansi ({claims.length})</p>
        {claims.length === 0 ? (
          <p className="modal-form__hint">Belum ada klaim garansi masuk.</p>
        ) : (
          <ul className="return-list">
            {claims.map((cl) => (
              <li key={cl.id} className="claim-item">
                <div className="claim-item__top">
                  <div>
                    <strong>{cl.claim_code}</strong> · {cl.item_name} ({cl.source_type} #{cl.reference_code})
                    <p className="modal-form__hint">
                      Pelanggan: {cl.customer_name}{cl.customer_phone ? ` (${cl.customer_phone})` : ""} · Keluhan: {cl.issue}
                    </p>
                  </div>
                  <span className="service-dialog__step-badge">{CLAIM_STATUS_LABELS[cl.status] || cl.status}</span>
                </div>
                <input
                  value={noteById[cl.id] !== undefined ? noteById[cl.id] : cl.resolution_note || ""}
                  disabled={busyId === cl.id}
                  onChange={(e) => setNoteById((prev) => ({ ...prev, [cl.id]: e.target.value }))}
                  placeholder="Catatan penanganan / solusi garansi"
                  className="field-input field-input--solid"
                />
                <div className="stock-item__actions">
                  {["diproses", "disetujui", "selesai", "ditolak"].map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={busyId === cl.id || cl.status === st}
                      onClick={() => changeStatus(cl, st)}
                      className={`btn-outline-sm ${st === "ditolak" ? "btn-outline-sm--danger" : ""}`}
                    >
                      {CLAIM_STATUS_LABELS[st]}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </dialog>
  );
}

function inferDeviceType(unitName) {
  return /(laptop|macbook|legion|rog|tuf|ideapad|vivobook|aspire|thinkpad|loq|zenbook|msi|dell|acer|asus|lenovo)/i.test(
    unitName || "",
  )
    ? "Laptop"
    : "HP";
}

const RETURN_DELIVERY_OPTIONS = [
  "Ambil di Tempat",
  "Antar Kurir NexService",
  "Kirim via Ekspedisi",
];

function Intake({ onClose, onSave }) {
  const ref = useRef(null);
  const [tags, setTags] = useState([]);
  const [returnDelivery, setReturnDelivery] = useState("Ambil di Tempat");
  const [returnAddress, setReturnAddress] = useState("");
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoFile, setPhotoFile] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const isReturnShipping =
    returnDelivery === "Antar Kurir NexService" || returnDelivery === "Kirim via Ekspedisi";

  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError("");
    const data = Object.fromEntries(new FormData(e.target));
    const complaint = [...tags, (data.other || "").trim()].filter(Boolean).join(", ");
    if (!complaint) return setError("Pilih atau tulis keluhannya dulu.");
    if (isReturnShipping && returnAddress.trim().length < 5) {
      return setError("Isi alamat pengiriman unit selesai lengkap dulu.");
    }

    setSaving(true);
    try {
      await onSave({
        ...data,
        complaint,
        returnDelivery,
        returnAddress: isReturnShipping ? returnAddress.trim() : "",
        photoFile,
      });
    } catch (err) {
      setError(err.message || "Gagal menyimpan tiket servis.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="intake-title" className="modal-dialog modal-dialog--wide">
      <form onSubmit={submit} className="modal-form">
        <div className="modal-form__header">
          <div>
            <h2 id="intake-title" className="modal-form__title">Terima Servis</h2>
            <p className="modal-form__note">Khusus pelanggan datang ke toko (offline). Otomatis masuk daftar Pelanggan.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="modal-form__close" disabled={saving}>
            <X />
          </button>
        </div>
        <label>Nama Pelanggan<input name="customer" required disabled={saving} className="field-input" /></label>
        <label>Nomor WhatsApp<input name="phone" type="tel" required disabled={saving} placeholder="0822-3937-8276" className="field-input" />
          <span className="modal-form__hint">Dipakai untuk kabar status dan persetujuan biaya</span>
        </label>
        <label>Perangkat<input name="unit" required disabled={saving} placeholder="Contoh: Iphone 15" className="field-input" /></label>
        <fieldset>
          <legend>Keluhan</legend>
          <div className="intake-tags">
            {complaints.map((c) => (
              <button
                key={c}
                type="button"
                disabled={saving}
                aria-pressed={tags.includes(c)}
                onClick={() => setTags((t) => (t.includes(c) ? t.filter((x) => x !== c) : [...t, c]))}
                className={`intake-tag ${tags.includes(c) ? "intake-tag--active" : ""}`}
              >
                {c}
              </button>
            ))}
          </div>
          <textarea name="other" rows={2} disabled={saving} placeholder="Lainnya" aria-label="Keluhan lainnya" className="field-input" />
        </fieldset>
        <label>Pengambilan Unit Setelah Selesai
          <select
            value={returnDelivery}
            disabled={saving}
            onChange={(e) => {
              setReturnDelivery(e.target.value);
              setError("");
            }}
            className="field-input field-input--solid"
          >
            {RETURN_DELIVERY_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        </label>
        {isReturnShipping && (
          <label>Alamat Pengiriman Unit Selesai
            <textarea
              rows={2}
              required
              disabled={saving}
              value={returnAddress}
              onChange={(e) => {
                setReturnAddress(e.target.value);
                setError("");
              }}
              placeholder="Jalan, nomor rumah, RT/RW, kecamatan, patokan..."
              className="field-input"
            />
            <span className="modal-form__hint">Biaya ongkir pengantaran diinformasikan ke pelanggan via WhatsApp</span>
          </label>
        )}
        <label className="intake-photo">
          {photoPreview ? <img src={photoPreview} alt="Foto unit" /> : <span><Camera className="intake-photo__icon" />Tambah Foto</span>}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={saving}
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                setPhotoFile(file);
                setPhotoPreview(URL.createObjectURL(file));
              }
            }}
          />
        </label>
        <p role="alert" className="modal-form__error">{error}</p>
        <button type="submit" disabled={saving} className="btn-cyan">
          {saving ? "Menyimpan..." : "Simpan dan buat tanda terima"}
        </button>
      </form>
    </dialog>
  );
}

export default function Service({ store, intake, setIntake, onMenuClick, onSendToKasir, onCreateAccount }) {
  const {
    services: list,
    warrantyClaims = [],
    technicians,
    createService,
    uploadServicePhoto,
    setStep,
    rejectService,
    createWarrantyClaim,
    updateWarrantyClaim,
  } = store;
  const techList = technicians?.length ? technicians : fallbackTechs;
  const [query, setQuery] = useState("");
  const [tech, setTech] = useState("Semua");
  const [openCode, setOpenCode] = useState(null);
  const [claimsOpen, setClaimsOpen] = useState(false);

  const activeClaimsCount = warrantyClaims.filter((c) => !["selesai", "ditolak"].includes(c.status)).length;

  const q = query.trim().toLowerCase();
  const shown = list.filter(
    (s) =>
      s.step >= 0 &&
      s.step <= 4 &&
      (tech === "Semua" || (s.detail.technician || "").split(", ").includes(tech)) &&
      `${s.code} ${s.unit} ${s.customer} ${s.detail.technician}`.toLowerCase().includes(q),
  );
  const opened = list.find((s) => s.code === openCode);

  const add = async ({ customer, phone, unit, complaint, returnDelivery, returnAddress, photoFile }) => {
    let photoUrl = "";
    if (photoFile) {
      photoUrl = await uploadServicePhoto(photoFile);
    }
    await createService({
      customer_name: customer,
      customer_phone: phone,
      device_type: inferDeviceType(unit),
      unit_name: unit,
      complaint,
      delivery_method: "Antar Sendiri ke Toko",
      return_delivery_method: returnDelivery || "Ambil di Tempat",
      return_address: returnAddress || "",
      photo_url: photoUrl,
    });
    setIntake(false);
  };

  return (
    <div className="page-container">
      <header className="page-header">
        <button type="button" onClick={onMenuClick} aria-label="Buka menu" className="menu-btn"><Menu /></button>
        <div className="page-header__title-wrap">
          <h1 className="page-title">ANTRIAN SERVICE</h1>
          <p className="page-subtitle">Ketuk Kartu Untuk Memperbarui Status</p>
        </div>
        <div className="service-header-actions">
          <button type="button" onClick={() => setClaimsOpen(true)} className="page-action-btn">
            <ShieldCheck /> Klaim Garansi{activeClaimsCount > 0 ? ` (${activeClaimsCount})` : ""}
          </button>
          <button type="button" onClick={() => setIntake(true)} className="page-action-btn">
            <Wrench /> Terima Service
          </button>
        </div>
      </header>
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari Nama Teknisi / Antrian Service" aria-label="Cari antrian" className="search-input" />
      <div className="chip-row">
        {["Semua", ...techList].map((t) => (
          <button key={t} type="button" onClick={() => setTech(t)} className={`chip-btn ${tech === t ? "chip-btn--active" : ""}`}>{t}</button>
        ))}
      </div>

      <div className="service-board">
        {serviceSteps.map((label, step) => {
          const cards = shown.filter((s) => s.step === step);
          return (
            <section key={label} className="service-col">
              <h2 className="service-col__title">
                {label}<span className="service-col__count">{cards.length}</span>
              </h2>
              <div className="service-col__list">
                {cards.map((s) => (
                  <button
                    key={s.code}
                    type="button"
                    onClick={() => setOpenCode(s.code)}
                    className={`service-card ${step === 2 ? "service-card--approval" : ""} ${step === 4 ? "service-card--completed" : ""}`}
                  >
                    <span className="service-card__code">{s.code}</span>

                    <span className="service-card__content">
                      <span className="service-card__unit">{s.unit}</span>
                      <span className="service-card__complaint">{s.detail.complaint}</span>

                      <span className="service-card__meta">
                        {(step === 2 || step === 3) && (
                          <b className="service-card__price">{s.detail.cost}</b>
                        )}

                        <span className="service-card__technician">
                          Teknisi: {s.detail.technician || "-"}
                        </span>

                        <span className="service-card__customer">
                          Customer: {s.customer || "-"} ({(s.channel || "walk_in") === "online" ? "Online" : "Di Toko"})
                        </span>

                        {s.detail.returnDeliveryMethod && s.detail.returnDeliveryMethod !== "Ambil di Tempat" && (
                          <span className="service-card__customer">
                            Pengantaran: {s.detail.returnDeliveryMethod}
                          </span>
                        )}

                        {s.waiting && (
                          <b className="service-card__waiting">
                            Sudah {s.waiting} Menunggu
                          </b>
                        )}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {opened && (
        <ServiceDetail
          key={opened.code}
          item={opened}
          technicians={techList}
          onClose={() => setOpenCode(null)}
          onStep={(step, patch) => setStep(openCode, step, patch)}
          onUploadPhoto={uploadServicePhoto}
          onReject={() => rejectService(openCode)}
          onCreateAccount={
            onCreateAccount
              ? (ticket) => {
                  setOpenCode(null);
                  onCreateAccount(ticket);
                }
              : undefined
          }
          onSendToKasir={
            onSendToKasir
              ? (code) => {
                  setOpenCode(null);
                  onSendToKasir(code);
                }
              : undefined
          }
        />
      )}
      {intake && <Intake onClose={() => setIntake(false)} onSave={add} />}
      {claimsOpen && (
        <WarrantyClaimsModal
          claims={warrantyClaims}
          onClose={() => setClaimsOpen(false)}
          onCreate={createWarrantyClaim}
          onUpdate={updateWarrantyClaim}
        />
      )}
    </div>
  );
}
