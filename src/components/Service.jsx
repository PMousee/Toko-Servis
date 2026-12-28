import { useEffect, useRef, useState } from "react";
import { Camera, Menu, Wrench, X } from "lucide-react";
import ServiceDetail from "./ServiceDetail.jsx";
import { complaints, serviceSteps, technicians } from "../data.js";

function Intake({ onClose, onSave }) {
  const ref = useRef(null);
  const [tags, setTags] = useState([]);
  const [photo, setPhoto] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
  }, []);

  const submit = (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    const complaint = [...tags, data.other.trim()].filter(Boolean).join(", ");
    if (!complaint) return setError("Pilih atau tulis keluhannya dulu.");
    onSave({ ...data, complaint, photo });
  };

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="intake-title" className="modal-dialog modal-dialog--wide">
      <form onSubmit={submit} className="modal-form">
        <div className="modal-form__header">
          <div>
            <h2 id="intake-title" className="modal-form__title">Terima Servis</h2>
            <p className="modal-form__note">Nomor servis dibuat otomatis</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="modal-form__close">
            <X />
          </button>
        </div>
        <label>Nama Pelanggan<input name="customer" required className="field-input" /></label>
        <label>Nomor WhatsApp<input name="phone" type="tel" required placeholder="0822-3937-8276" className="field-input" />
          <span className="modal-form__hint">Dipakai untuk kabar status dan persetujuan biaya</span>
        </label>
        <label>Perangkat<input name="unit" required placeholder="Contoh: Iphone 15" className="field-input" /></label>
        <fieldset>
          <legend>Keluhan</legend>
          <div className="intake-tags">
            {complaints.map((c) => (
              <button key={c} type="button" aria-pressed={tags.includes(c)} onClick={() => setTags((t) => (t.includes(c) ? t.filter((x) => x !== c) : [...t, c]))} className={`intake-tag ${tags.includes(c) ? "intake-tag--active" : ""}`}>
                {c}
              </button>
            ))}
          </div>
          <textarea name="other" rows={2} placeholder="Lainnya" aria-label="Keluhan lainnya" className="field-input" />
        </fieldset>
        <label className="intake-photo">
          {photo ? <img src={photo} alt="Foto unit" /> : <span><Camera className="intake-photo__icon" />Tambah Foto</span>}
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files[0] && setPhoto(URL.createObjectURL(e.target.files[0]))} />
        </label>
        <p role="alert" className="modal-form__error">{error}</p>
        <button type="submit" className="btn-cyan">Simpan dan buat tanda terima</button>
      </form>
    </dialog>
  );
}

export default function Service({ store, intake, setIntake, onMenuClick }) {
  const { services: list, setServices: setList, setStep, removeService } = store;
  const [query, setQuery] = useState("");
  const [tech, setTech] = useState("Semua");
  const [openCode, setOpenCode] = useState(null);

  const q = query.trim().toLowerCase();
  const shown = list.filter(
    (s) =>
      (tech === "Semua" || s.detail.technician.split(", ").includes(tech)) &&
      `${s.code} ${s.unit} ${s.detail.technician}`.toLowerCase().includes(q),
  );
  const opened = list.find((s) => s.code === openCode);

  const add = ({ customer, phone, unit, complaint, photo }) => {
    const no = Math.max(...list.map((s) => Number(s.code.slice(4)))) + 1;
    const code = `SRV-${String(no).padStart(4, "0")}`;
    setList((prev) => [...prev, { step: 0, code, unit, customer, detail: { phone, complaint, photo, technician: "-", work: "-", cost: "-", times: [] } }]);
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
        {["Semua", ...technicians].map((t) => (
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
        <ServiceDetail key={opened.code} item={opened} onClose={() => setOpenCode(null)} onStep={(step, patch) => setStep(openCode, step, patch)}
          onHandover={() => { removeService(openCode); setOpenCode(null); }} />
      )}
      {intake && <Intake onClose={() => setIntake(false)} onSave={add} />}
    </div>
  );
}
