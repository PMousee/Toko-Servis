import { useEffect, useRef, useState } from "react";
import { Camera, Menu, Wrench, X } from "lucide-react";
import ServiceDetail from "./ServiceDetail.jsx";
import { complaints, serviceSteps, technicians as fallbackTechs } from "../data.js";

function inferDeviceType(unitName) {
  return /(laptop|macbook|legion|rog|tuf|ideapad|vivobook|aspire|thinkpad|loq|zenbook|msi|dell|acer|asus|lenovo)/i.test(
    unitName || "",
  )
    ? "Laptop"
    : "HP";
}

function Intake({ onClose, onSave }) {
  const ref = useRef(null);
  const [tags, setTags] = useState([]);
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoFile, setPhotoFile] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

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

    setSaving(true);
    try {
      await onSave({ ...data, complaint, photoFile });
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
            <p className="modal-form__note">Nomor servis dibuat otomatis</p>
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

export default function Service({ store, intake, setIntake, onMenuClick, onSendToKasir }) {
  const { services: list, technicians, createService, uploadServicePhoto, setStep, rejectService, removeService } = store;
  const techList = technicians?.length ? technicians : fallbackTechs;
  const [query, setQuery] = useState("");
  const [tech, setTech] = useState("Semua");
  const [openCode, setOpenCode] = useState(null);

  const q = query.trim().toLowerCase();
  const shown = list.filter(
    (s) =>
      s.step >= 0 &&
      s.step <= 4 &&
      (tech === "Semua" || (s.detail.technician || "").split(", ").includes(tech)) &&
      `${s.code} ${s.unit} ${s.customer} ${s.detail.technician}`.toLowerCase().includes(q),
  );
  const opened = list.find((s) => s.code === openCode);

  const add = async ({ customer, phone, unit, complaint, photoFile }) => {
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
        <button type="button" onClick={() => setIntake(true)} className="page-action-btn">
          <Wrench /> Terima Service
        </button>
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
                          Customer: {s.customer || "-"}
                        </span>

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
          onReject={async () => {
            await rejectService(openCode);
            setOpenCode(null);
          }}
          onHandover={async () => {
            await removeService(openCode);
            setOpenCode(null);
          }}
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
    </div>
  );
}
