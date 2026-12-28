import { useState } from "react";
import {
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Search,
  Smartphone,
} from "lucide-react";

const SAMPLE_TICKETS = [
  {
    code: "SRV-2048",
    pillLabel: "#SRV-2048 (Perlu Setuju)",
    unit: "iPhone 13 (128GB)",
    phone: "081234567890",
    status: "approval", // "approval" | "progress" | "ready" | "rejected"
    statusLabel: "Setujui Biaya",
    receivedAt: "27 Des, 10:15",
    estimateDone: "Hari ini, 17:30",
    technician: "Teknisi Raka",
    partType: "Sparepart Original",
    items: [
      ["Ganti Baterai Original iPhone 13", 420000],
      ["Pembersihan & Seal Waterproof", 30000],
    ],
    total: 450000,
    photoNote:
      "Catatan penerimaan: Layar depan utuh tanpa retak, baterai health 74%, tombol volume & port charger berfungsi normal.",
    steps: [
      { title: "Unit Diterima", desc: "Tanda terima & foto kondisi unit dibuat", time: "10:15", state: "done" },
      { title: "Unit Dicek Teknisi", desc: "Diagnosa selesai oleh Teknisi Raka", time: "11:40", state: "done" },
      { title: "Setujui Biaya", desc: "Menunggu konfirmasi biaya final Rp 450.000", time: "Aktif", state: "active" },
      { title: "Pengerjaan & Ambil Unit", desc: "Garansi servis 30 hari setelah selesai", time: "-", state: "pending" },
    ],
  },
  {
    code: "SRV-1892",
    pillLabel: "#SRV-1892 (Siap Ambil)",
    unit: "ASUS TUF Gaming A15",
    phone: "081298765432",
    status: "ready",
    statusLabel: "Siap Ambil",
    receivedAt: "25 Des, 14:20",
    estimateDone: "Selesai, 16:00",
    technician: "Teknisi Dearly",
    partType: "Sparepart Original",
    items: [
      ["Cleaning & Ganti Thermal Paste", 200000],
      ["Pengecekan Kipas & Port", 50000],
    ],
    total: 250000,
    photoNote:
      "Catatan penerimaan: Bodi mulus, layar normal, suhu cepat panas saat bermain game.",
    steps: [
      { title: "Unit Diterima", desc: "Tanda terima & foto kondisi unit dibuat", time: "14:20", state: "done" },
      { title: "Unit Dicek Teknisi", desc: "Diagnosa selesai oleh Teknisi Dearly", time: "15:10", state: "done" },
      { title: "Setujui Biaya", desc: "Biaya final Rp 250.000 telah disetujui", time: "15:35", state: "done" },
      { title: "Pengerjaan & Ambil Unit", desc: "Unit selesai & siap diambil di Jl. Braga No.50", time: "Aktif", state: "done" },
    ],
  },
];

const rupiah = (n) => `Rp ${n.toLocaleString("id-ID")}`;

function mapStoreTicket(s) {
  const numericCost = Number(String(s.detail?.cost || "").replace(/\D/g, "")) || 0;
  const statusMap = {
    0: ["received", "Diterima"],
    1: ["checking", "Dicek Teknisi"],
    2: ["approval", "Setujui Biaya"],
    3: ["progress", "Dikerjakan"],
    4: ["ready", "Siap Ambil"],
  };
  const [status, statusLabel] = statusMap[s.step] ?? ["received", "Diterima"];
  const stepStates = (idx) => (idx < s.step ? "done" : idx === s.step ? "active" : "pending");
  const isReady = s.step >= 4;

  return {
    code: s.code,
    unit: s.unit,
    phone: s.detail?.phone || "-",
    status,
    statusLabel,
    receivedAt: s.detail?.times?.[0] || "Hari ini",
    estimateDone: isReady ? "Selesai" : "Menunggu konfirmasi",
    technician: s.detail?.technician && s.detail.technician !== "-" ? `Teknisi ${s.detail.technician}` : "Belum ditentukan",
    partType: "Cek Diagnosa",
    items: [[s.detail?.complaint || "Pengecekan unit", numericCost]],
    total: numericCost,
    photo: s.detail?.photo || "",
    photoNote: `Catatan penerimaan: ${s.detail?.complaint || "Unit diterima untuk pengecekan."}`,
    steps: [
      { title: "Unit Diterima", desc: "Tanda terima & foto kondisi unit dibuat", time: s.detail?.times?.[0] || "-", state: stepStates(0) },
      { title: "Unit Dicek Teknisi", desc: s.detail?.technician && s.detail.technician !== "-" ? `Ditangani oleh ${s.detail.technician}` : "Menunggu giliran pengecekan", time: s.detail?.times?.[1] || (s.step === 1 ? "Aktif" : "-"), state: stepStates(1) },
      { title: "Setujui Biaya", desc: numericCost ? `Konfirmasi biaya final ${rupiah(numericCost)}` : "Menunggu estimasi biaya", time: s.step === 2 ? "Aktif" : "-", state: stepStates(2) },
      { title: "Pengerjaan & Ambil Unit", desc: "Garansi servis 30 hari setelah selesai", time: s.step >= 3 ? "Aktif" : "-", state: s.step >= 4 ? "done" : s.step === 3 ? "active" : "pending" },
    ],
  };
}

export default function Lacak({ store, initialQuery = "" }) {
  const [samples, setSamples] = useState(SAMPLE_TICKETS);
  const [query, setQuery] = useState(initialQuery || "SRV-2048");
  const [activeCode, setActiveCode] = useState(initialQuery ? initialQuery.toUpperCase() : "SRV-2048");
  const [notFound, setNotFound] = useState(false);
  const [actionMsg, setActionMsg] = useState("");

  const findTicket = (raw) => {
    const clean = raw.trim().toUpperCase().replace(/^#/, "");
    const digits = raw.replace(/\D/g, "");
    const sample = samples.find(
      (t) => t.code === clean || (digits.length >= 8 && t.phone.replace(/\D/g, "") === digits),
    );
    if (sample) return sample;

    const fromStore = (store?.services || []).find(
      (s) =>
        s.code.toUpperCase() === clean ||
        s.code.toUpperCase() === clean.replace(/^NX/, "SRV") ||
        (digits.length >= 8 && (s.detail?.phone || "").replace(/\D/g, "") === digits),
    );
    return fromStore ? mapStoreTicket(fromStore) : null;
  };

  const current = findTicket(activeCode);

  const handleSearch = (e) => {
    e.preventDefault();
    setActionMsg("");
    const found = findTicket(query);
    if (found) {
      setActiveCode(found.code);
      setNotFound(false);
    } else {
      setNotFound(true);
    }
  };

  const pickSample = (code) => {
    setQuery(code);
    setActiveCode(code);
    setNotFound(false);
    setActionMsg("");
  };

  const handleDecision = (decision) => {
    if (!current) return;
    const isSample = samples.some((t) => t.code === current.code);
    if (isSample) {
      setSamples((prev) =>
        prev.map((t) => {
          if (t.code !== current.code) return t;
          if (decision === "approve") {
            return {
              ...t,
              status: "progress",
              statusLabel: "Dikerjakan",
              steps: t.steps.map((st, idx) =>
                idx === 2
                  ? { ...st, state: "done", desc: `Biaya final ${rupiah(t.total)} telah disetujui`, time: "Baru saja" }
                  : idx === 3
                    ? { ...st, state: "active", time: "Aktif" }
                    : st,
              ),
            };
          }
          return {
            ...t,
            status: "rejected",
            statusLabel: "Ditolak",
          };
        }),
      );
    } else if (decision === "approve" && store?.setStep) {
      store.setStep(current.code, 3);
    }

    setActionMsg(
      decision === "approve"
        ? "Terima kasih! Biaya disetujui, teknisi akan segera mengerjakan unit kamu."
        : "Perbaikan ditolak. Unit dapat diambil kembali tanpa biaya pengecekan.",
    );
  };

  const badgeTone =
    current?.status === "ready"
      ? "lacak-badge--ready"
      : current?.status === "progress"
        ? "lacak-badge--progress"
        : current?.status === "rejected"
          ? "lacak-badge--rejected"
          : "lacak-badge--approval";

  return (
    <main className="lacak-main">
      <div className="lacak-top">
        <div className="lacak-top__left">
          <h1 className="lacak-title">Lacak Status Servis</h1>
          <div className="lacak-pills">
            {samples.map((t) => (
              <button
                key={t.code}
                type="button"
                onClick={() => pickSample(t.code)}
                className={`lacak-pill ${activeCode === t.code && !notFound ? "lacak-pill--active" : ""}`}
              >
                {t.pillLabel}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSearch} className="lacak-search">
          <Search className="lacak-search__icon" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="SRV-2048 atau nomor HP"
            aria-label="Nomor servis atau nomor HP"
            className="lacak-search__input"
          />
          <button type="submit" className="lacak-search__btn">
            Cek
          </button>
        </form>
      </div>

      {notFound || !current ? (
        <div className="lacak-card lacak-empty">
          <p>
            Data servis untuk <strong>&ldquo;{query}&rdquo;</strong> tidak ditemukan. Coba pilih{" "}
            <strong>#SRV-2048</strong> atau <strong>#SRV-1892</strong> di atas.
          </p>
        </div>
      ) : (
        <div className="lacak-grid">
          <div className="lacak-col">
            <section className="lacak-card lacak-summary">
              <div className="lacak-summary__head">
                <div>
                  <p className="lacak-summary__code">#{current.code}</p>
                  <h2 className="lacak-summary__unit">{current.unit}</h2>
                </div>
                <span className={`lacak-badge ${badgeTone}`}>{current.statusLabel}</span>
              </div>
              <div className="lacak-summary__meta">
                <div>
                  <span>Masuk Unit</span>
                  <strong>{current.receivedAt}</strong>
                </div>
                <div>
                  <span>Estimasi Selesai</span>
                  <strong>{current.estimateDone}</strong>
                </div>
              </div>
            </section>

            <section className="lacak-card">
              <h2 className="lacak-card__title">Progres Pengerjaan</h2>
              <ol className="lacak-timeline">
                {current.steps.map((st) => (
                  <li key={st.title} className="lacak-step">
                    <span className={`lacak-step__dot lacak-step__dot--${st.state}`}>
                      {st.state === "done" ? <Check strokeWidth={3} /> : <Clock />}
                    </span>
                    <div className="lacak-step__text">
                      <strong>{st.title}</strong>
                      <p>{st.desc}</p>
                    </div>
                    <span className={`lacak-step__time ${st.state === "active" ? "lacak-step__time--active" : ""}`}>
                      {st.time}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          <div className="lacak-col">
            <section className="lacak-card">
              <h2 className="lacak-card__title">Diagnosa &amp; Biaya Final</h2>
              <p className="lacak-card__sub">
                Dicek oleh {current.technician} · {current.partType}
              </p>

              <dl className="lacak-cost-list">
                {current.items.map(([label, price]) => (
                  <div key={label} className="lacak-cost-row">
                    <dt>{label}</dt>
                    <dd>{price > 0 ? rupiah(price) : "Cek Dulu"}</dd>
                  </div>
                ))}
                <div className="lacak-cost-total">
                  <dt>Total Biaya Final</dt>
                  <dd>{current.total > 0 ? rupiah(current.total) : "Menunggu Cek"}</dd>
                </div>
              </dl>

              <p className="lacak-warranty">
                Garansi servis 30 hari berlaku setelah unit diambil. Kamu bisa menolak tanpa biaya pengecekan.
              </p>

              {current.status === "approval" && (
                <div className="lacak-actions">
                  <button
                    type="button"
                    onClick={() => handleDecision("reject")}
                    className="lacak-btn lacak-btn--reject"
                  >
                    Tolak
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision("approve")}
                    className="lacak-btn lacak-btn--approve"
                  >
                    Setujui Biaya
                  </button>
                </div>
              )}

              {current.status === "ready" && (
                <div className="lacak-ready-banner">
                  <CheckCircle2 />
                  <span>Unit sudah selesai dan siap diambil di NexService, Jl. Braga No.50.</span>
                </div>
              )}

              {actionMsg && (
                <p role="status" className="lacak-action-msg">
                  {actionMsg}
                </p>
              )}
            </section>

            <section className="lacak-card">
              <div className="lacak-photo-head">
                <h2 className="lacak-card__title">Foto Kondisi Unit</h2>
                <span>Saat diterima</span>
              </div>
              <div className="lacak-photo-box">
                {current.photo ? (
                  <img src={current.photo} alt={`Kondisi ${current.unit}`} />
                ) : (
                  <div className="lacak-photo-placeholder">
                    <Smartphone className="lacak-photo-placeholder__icon" strokeWidth={1.3} />
                    <span>
                      <Camera /> Foto kondisi awal saat unit diterima
                    </span>
                  </div>
                )}
              </div>
              <p className="lacak-photo-note">{current.photoNote}</p>
            </section>
          </div>
        </div>
      )}
    </main>
  );
}
