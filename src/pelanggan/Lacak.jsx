import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Search,
  Smartphone,
} from "lucide-react";
import { formatTimeId, STATUS_LABELS, STATUS_TO_STEP } from "../lib/api/mappers.js";

const rupiah = (n) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;

function mapApiTicket(t) {
  if (!t) return null;
  const step = STATUS_TO_STEP[t.status] ?? 0;
  const statusMap = {
    diterima: ["received", "Diterima"],
    dicek_teknisi: ["checking", "Dicek Teknisi"],
    menunggu_persetujuan: ["approval", "Setujui Biaya"],
    dikerjakan: ["progress", "Dikerjakan"],
    siap_diambil: ["ready", "Siap Ambil"],
    diambil: ["ready", "Selesai"],
    dibatalkan: ["rejected", "Ditolak"],
  };
  const [status, statusLabel] = statusMap[t.status] ?? ["received", STATUS_LABELS[t.status] || "Diterima"];
  const logsByStatus = {};
  for (const log of t.logs || []) {
    logsByStatus[log.status] = log;
  }

  const total = Number(t.final_cost || t.estimated_cost || 0);
  const items =
    Array.isArray(t.items) && t.items.length > 0
      ? t.items.map((i) => [i.label, Number(i.amount || 0)])
      : [[t.diagnosis_work || t.complaint || "Pengecekan unit", total]];

  const stepState = (idx) => {
    if (t.status === "dibatalkan") return idx < 2 ? "done" : idx === 2 ? "active" : "pending";
    if (t.status === "diambil" || t.status === "siap_diambil") return "done";
    if (idx < step) return "done";
    if (idx === step) return "active";
    return "pending";
  };

  return {
    code: t.code,
    unit: t.unit_name,
    rawStatus: t.status,
    canDecide: Boolean(t.can_decide),
    status,
    statusLabel,
    receivedAt: formatTimeId(t.created_at),
    estimateDone:
      t.status === "siap_diambil" || t.status === "diambil"
        ? `Selesai, ${formatTimeId(t.completed_at || t.handed_over_at)}`
        : t.status === "dibatalkan"
          ? "Dibatalkan"
          : "Menunggu konfirmasi",
    technician:
      t.technician_name && t.technician_name !== "-"
        ? `Teknisi ${t.technician_name}`
        : "Belum ditentukan",
    partType: t.part_type || "Cek Diagnosa",
    items,
    total,
    photo: t.photo_url || "",
    photoNote: t.photo_note || `Catatan penerimaan: ${t.complaint || "Unit diterima untuk pengecekan."}`,
    steps: [
      {
        title: "Unit Diterima",
        desc: logsByStatus.diterima?.note || "Tanda terima & foto kondisi unit dibuat",
        time: logsByStatus.diterima ? formatTimeId(logsByStatus.diterima.created_at) : formatTimeId(t.created_at),
        state: stepState(0),
      },
      {
        title: "Unit Dicek Teknisi",
        desc:
          logsByStatus.dicek_teknisi?.note ||
          (t.technician_name && t.technician_name !== "-"
            ? `Diagnosa oleh Teknisi ${t.technician_name}`
            : "Menunggu giliran pengecekan"),
        time: logsByStatus.dicek_teknisi ? formatTimeId(logsByStatus.dicek_teknisi.created_at) : step === 1 ? "Aktif" : "-",
        state: stepState(1),
      },
      {
        title: "Setujui Biaya",
        desc:
          logsByStatus.menunggu_persetujuan?.note ||
          (total > 0 ? `Konfirmasi biaya final ${rupiah(total)}` : "Menunggu estimasi biaya"),
        time:
          step > 2 && t.status !== "dibatalkan"
            ? formatTimeId(logsByStatus.dikerjakan?.created_at || logsByStatus.menunggu_persetujuan?.created_at)
            : step === 2
              ? "Aktif"
              : "-",
        state: stepState(2),
      },
      {
        title: "Pengerjaan & Ambil Unit",
        desc:
          t.status === "diambil"
            ? "Sudah dibayar di kasir & unit telah diserahkan"
            : t.status === "siap_diambil"
              ? "Unit selesai — silakan bayar di kasir & ambil di Jl. Braga No.50"
              : "Garansi servis 30 hari setelah selesai",
        time:
          logsByStatus.siap_diambil || logsByStatus.diambil
            ? formatTimeId((logsByStatus.diambil || logsByStatus.siap_diambil).created_at)
            : step === 3
              ? "Aktif"
              : "-",
        state: step >= 4 && t.status !== "dibatalkan" ? "done" : step === 3 ? "active" : "pending",
      },
    ],
  };
}

export default function Lacak({ store, initialQuery = "" }) {
  const pills = (store?.customerSummary?.history || [])
    .filter((h) => h.type === "Servis" && h.code)
    .slice(0, 4)
    .map((h) => ({ code: h.code, pillLabel: `#${h.code} (${h.badge})` }));

  const defaultCode = initialQuery || pills[0]?.code || "";

  const [query, setQuery] = useState(defaultCode);
  const [activeCode, setActiveCode] = useState(defaultCode);
  const [current, setCurrent] = useState(null);
  const [loading, setLoading] = useState(Boolean(defaultCode));
  const [notFound, setNotFound] = useState(false);
  const [searchedQuery, setSearchedQuery] = useState("");
  const [actionMsg, setActionMsg] = useState("");
  const [deciding, setDeciding] = useState(false);
  const userSelectedRef = useRef(false);
  const prevInitialQueryRef = useRef(initialQuery);
  const lastAutoLoadedRef = useRef("");

  const { trackService, respondApproval, liveTick = 0 } = store;

  const loadTicket = useCallback(
    async (searchText) => {
      const clean = searchText?.trim();
      if (!clean) return;
      setLoading(true);
      setNotFound(false);
      setSearchedQuery(clean);
      try {
        const ticket = await trackService(clean);
        setCurrent(mapApiTicket(ticket));
        setActiveCode(ticket.code);
      } catch {
        setCurrent(null);
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    },
    [trackService],
  );

  // Silent real-time refresh for the currently viewed ticket when store updates
  useEffect(() => {
    if (!activeCode || !liveTick) return;
    let active = true;
    trackService(activeCode)
      .then((ticket) => {
        if (active && ticket) setCurrent(mapApiTicket(ticket));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeCode, liveTick, trackService]);

  useEffect(() => {
    // If parent explicitly navigated with a new initialQuery, reset manual lock and load it
    if (initialQuery && initialQuery !== prevInitialQueryRef.current) {
      prevInitialQueryRef.current = initialQuery;
      userSelectedRef.current = false;
      lastAutoLoadedRef.current = "";
    }

    // Never overwrite a ticket the user manually searched or clicked
    if (userSelectedRef.current) return;

    const target = initialQuery || defaultCode;
    if (!target || lastAutoLoadedRef.current === target) return;
    lastAutoLoadedRef.current = target;

    let active = true;
    trackService(target)
      .then((ticket) => {
        if (!active) return;
        setQuery(target);
        setCurrent(mapApiTicket(ticket));
        setActiveCode(ticket.code);
        setNotFound(false);
      })
      .catch(() => {
        if (!active) return;
        setCurrent(null);
        setNotFound(true);
        setSearchedQuery(target);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [initialQuery, defaultCode, trackService]);

  const handleSearch = (e) => {
    e.preventDefault();
    userSelectedRef.current = true;
    setActionMsg("");
    loadTicket(query);
  };

  const pickSample = (code) => {
    userSelectedRef.current = true;
    setQuery(code);
    setActionMsg("");
    loadTicket(code);
  };

  const handleDecision = async (decision) => {
    if (!current || deciding) return;
    setDeciding(true);
    setActionMsg("");
    try {
      const res = await respondApproval(current.code, decision);
      if (res?.ticket) {
        setCurrent(mapApiTicket(res.ticket));
      }
      setActionMsg(
        res?.message ||
          (decision === "approve"
            ? "Terima kasih! Biaya disetujui, teknisi akan segera mengerjakan unit kamu."
            : "Perbaikan ditolak. Unit dapat diambil kembali tanpa biaya pengecekan."),
      );
    } catch (err) {
      setActionMsg(err.message || "Gagal menyimpan keputusan.");
    } finally {
      setDeciding(false);
    }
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
          {pills.length > 0 && (
            <div className="lacak-pills">
              {pills.map((t) => (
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
          )}
        </div>

        <form onSubmit={handleSearch} className="lacak-search">
          <Search className="lacak-search__icon" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="SRV-0001 atau nomor HP"
            aria-label="Nomor servis atau nomor HP"
            className="lacak-search__input"
          />
          <button type="submit" disabled={loading} className="lacak-search__btn">
            {loading ? "..." : "Cek"}
          </button>
        </form>
      </div>

      {loading && !current ? (
        <div className="lacak-card lacak-empty">
          <p>Memuat status servis...</p>
        </div>
      ) : notFound ? (
        <div className="lacak-card lacak-empty">
          <p>
            Data servis untuk <strong>&ldquo;{searchedQuery || query}&rdquo;</strong> tidak ditemukan.
            Pastikan kode servis atau nomor HP yang dimasukkan sudah benar.
          </p>
        </div>
      ) : !current ? (
        <div className="lacak-card lacak-empty">
          <p>
            Belum ada tiket servis aktif. Buat booking di menu <strong>Service</strong> atau masukkan
            kode servis / nomor HP pada kolom pencarian di atas.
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

              {current.status === "approval" && current.canDecide && (
                <div className="lacak-actions">
                  <button
                    type="button"
                    disabled={deciding}
                    onClick={() => handleDecision("reject")}
                    className="lacak-btn lacak-btn--reject"
                  >
                    {deciding ? "Memproses..." : "Tolak"}
                  </button>
                  <button
                    type="button"
                    disabled={deciding}
                    onClick={() => handleDecision("approve")}
                    className="lacak-btn lacak-btn--approve"
                  >
                    {deciding ? "Memproses..." : "Setujui Biaya"}
                  </button>
                </div>
              )}

              {current.status === "approval" && !current.canDecide && (
                <p className="lacak-action-msg">
                  Persetujuan biaya hanya dapat dilakukan oleh akun pemilik unit ini (atau secara lisan di toko untuk servis walk-in).
                </p>
              )}

              {current.status === "ready" && (
                <div className="lacak-ready-banner">
                  <CheckCircle2 />
                  <span>
                    {current.rawStatus === "diambil"
                      ? "Pembayaran di kasir selesai dan unit telah diserahkan. Garansi servis 30 hari aktif."
                      : "Unit sudah selesai! Silakan bayar di kasir dan ambil unit di NexService, Jl. Braga No.50."}
                  </span>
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
