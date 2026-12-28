import { useEffect, useRef, useState } from "react";
import { X, Check } from "lucide-react";
import { serviceSteps, technicians } from "../data.js";

export default function ServiceDetail({ item, onClose, onStep, onHandover }) {
  const ref = useRef(null);
  const [message, setMessage] = useState("");
  const [tech, setTech] = useState(technicians[0]);
  const [work, setWork] = useState("");
  const [cost, setCost] = useState("");

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const { detail, step } = item;
  const soon = (name) => () => setMessage(`${name} belum tersambung.`);

  const actions = {
    0: [["Mulai Pengecekan", "primary full", () => onStep(1, { technician: tech })]],
    1: [["Kirim persetujuan ke pelanggan", "primary full", () =>
      work.trim() && Number(cost) > 0
        ? onStep(2, { work: work.trim(), cost: `Rp ${Number(cost).toLocaleString("id-ID")}` })
        : setMessage("Isi hasil diagnosis dan biaya dulu.")]],
    2: [
      ["Pelanggan Setuju", "primary", () => onStep(3)],
      ["Pelanggan Menolak", "danger", soon("Penolakan")],
      ["Kirim Pengingat", "secondary full", soon("Pengingat")],
    ],
    3: [["Tandai Selesai", "primary full", () => onStep(4)]],
    4: [
      ["Hubungi Pelanggan", "secondary", soon("Kontak pelanggan")],
      ["Serahkan unit dan bayar", "primary", onHandover],
    ],
  }[step];

  const rows = step < 2
    ? []
    : step === 4
      ? [["Tagihan", detail.cost], ["Garansi Servis", "30 hari sejak diserahkan"]]
      : [["Pekerjaan", detail.work], ["Biaya", detail.cost]];

  const infoRows = [
    ["Keluhan", detail.complaint],
    ...(step > 0 ? [["Teknisi", detail.technician]] : []),
  ];

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="service-title"
      className="service-dialog"
    >
      <div className="service-dialog__body">
        <header className="service-dialog__header">
          <div className="service-dialog__header-info">
            <p className="service-dialog__eyebrow">Detail servis</p>
            <h2 id="service-title" className="service-dialog__title">{item.unit}</h2>
            <p className="service-dialog__sub">{item.code} · {item.customer} · {detail.phone}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="service-dialog__close">
            <X />
          </button>
        </header>

        <div className="service-dialog__grid">
          <section className="service-dialog__col">
            <div className="service-dialog__box">
              <dl className="service-dialog__dl">
                {infoRows.map(([label, value]) => (
                  <div key={label} className="service-dialog__dl-row">
                    <dt className="service-dialog__dt">{label}</dt>
                    <dd className="service-dialog__dd">{value || "-"}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div>
              <p className="service-dialog__photo-label">Foto perangkat</p>
              <div className="service-dialog__photo">
                {detail.photo
                  ? <img src={detail.photo} alt={`Foto ${item.unit}`} />
                  : <span className="service-dialog__photo-empty">Belum ada foto</span>}
              </div>
            </div>
          </section>

          <section className="service-dialog__col">
            <div className="service-dialog__box service-dialog__box--progress">
              <div className="service-dialog__progress-head">
                <h3 className="service-dialog__progress-title">Progress servis</h3>
                <span className="service-dialog__step-badge">
                  Tahap {step + 1}/{serviceSteps.length}
                </span>
              </div>
              <ol className="service-dialog__steps">
                {serviceSteps.map((label, i) => {
                  const complete = i < step;
                  const current = i === step;
                  const dotClass = complete
                    ? "service-dialog__step-dot--complete"
                    : current
                      ? "service-dialog__step-dot--current"
                      : "";
                  const labelClass = current
                    ? "service-dialog__step-label--current"
                    : complete
                      ? "service-dialog__step-label--complete"
                      : "";
                  return (
                    <li key={label} aria-current={current ? "step" : undefined} className="service-dialog__step">
                      <span className={`service-dialog__step-dot ${dotClass}`}>
                        {complete && <Check className="service-dialog__step-check" strokeWidth={3} />}
                        {current && <span className="service-dialog__step-inner" />}
                      </span>
                      <div className="service-dialog__step-text">
                        <p className={`service-dialog__step-label ${labelClass}`}>{label}</p>
                        {complete && <p className="service-dialog__step-time">{detail.times?.[i] || "-"}</p>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>

            {rows.length > 0 && (
              <div className="service-dialog__box">
                <dl className="service-dialog__dl service-dialog__dl--compact">
                  {rows.map(([label, value]) => (
                    <div key={label} className="service-dialog__dl-row service-dialog__dl-row--wide">
                      <dt className="service-dialog__dt">{label}</dt>
                      <dd className="service-dialog__dd">{value || "-"}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {step === 0 && (
              <label className="service-dialog__label">
                Teknisi yang menangani
                <select value={tech} onChange={(e) => setTech(e.target.value)} className="service-dialog__select">
                  {technicians.map((t) => <option key={t}>{t}</option>)}
                </select>
              </label>
            )}

            {step === 1 && (
              <div className="service-dialog__form-group">
                <label className="service-dialog__label">Hasil diagnosis
                  <textarea value={work} onChange={(e) => setWork(e.target.value)}
                    placeholder="Contoh: LCD rusak, kabel flex robek"
                    className="service-dialog__input service-dialog__textarea" />
                </label>
                <label className="service-dialog__label">Biaya perbaikan (Rp)
                  <input inputMode="numeric" value={cost} onChange={(e) => setCost(e.target.value.replace(/\D/g, ""))}
                    placeholder="450000"
                    className="service-dialog__input" />
                </label>
              </div>
            )}

            <div className="service-dialog__actions">
              {actions.map(([label, style, onClick]) => {
                const variant = style.includes("primary")
                  ? "service-dialog__action-btn--primary"
                  : style.includes("danger")
                    ? "service-dialog__action-btn--danger"
                    : "service-dialog__action-btn--secondary";
                const full = style.includes("full") ? "service-dialog__action-btn--full" : "";
                return (
                  <button key={label} type="button" onClick={onClick}
                    className={`service-dialog__action-btn ${variant} ${full}`}>
                    {label}
                  </button>
                );
              })}
            </div>
            <p role="status" aria-live="polite" className="service-dialog__status">{message}</p>
          </section>
        </div>
      </div>
    </dialog>
  );
}
