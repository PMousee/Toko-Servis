import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  CheckCircle2,
  Clock,
  MessageSquareText,
  Package,
  Search,
  Smartphone,
  Store,
  Truck,
} from "lucide-react";
import { formatTimeId, STATUS_LABELS, STATUS_TO_STEP } from "../lib/api/mappers.js";
import { calcInstallmentQuote, INSTALLMENT_TENORS } from "../lib/installments.js";

const rupiah = (n) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;
const WA_NUMBER = process.env.NEXT_PUBLIC_STORE_WHATSAPP || "6289699128498";

const RETURN_DELIVERY_OPTIONS = [
  {
    id: "Ambil di Tempat",
    title: "Siap Diambil di Tempat",
    desc: "Ambil langsung di NexService, Jl. Braga No.50.",
    icon: Store,
  },
  {
    id: "Antar Kurir NexService",
    title: "Diantar Kurir NexService",
    desc: "Unit diantar kurir NexService ke alamat Anda.",
    icon: Truck,
  },
  {
    id: "Kirim via Ekspedisi",
    title: "Dikirim via Ekspedisi",
    desc: "Dikirim via ekspedisi dengan packing aman.",
    icon: Package,
  },
];

const SHIPPING_DELIVERIES = new Set(["Antar Kurir NexService", "Kirim via Ekspedisi"]);
const WA_PAYMENT_METHODS = new Set(["Transfer", "QRIS", "Cicilan"]);

function getPaymentOptions(deliveryMethod) {
  if (deliveryMethod === "Kirim via Ekspedisi") {
    return [
      { id: "Transfer", label: "Transfer Bank" },
      { id: "QRIS", label: "QRIS" },
      { id: "Cicilan", label: "Cicilan (3/6/12 Bln)" },
    ];
  }
  if (deliveryMethod === "Antar Kurir NexService") {
    return [
      { id: "Transfer", label: "Transfer Bank" },
      { id: "QRIS", label: "QRIS" },
      { id: "Tunai", label: "Tunai (Bayar ke Kurir)" },
      { id: "Cicilan", label: "Cicilan (3/6/12 Bln)" },
    ];
  }
  return [
    { id: "Tunai", label: "Tunai (Bayar di Kasir)" },
    { id: "Transfer", label: "Transfer Bank" },
    { id: "QRIS", label: "QRIS" },
    { id: "Cicilan", label: "Cicilan (3/6/12 Bln)" },
  ];
}

function getDefaultReturnDelivery(ticket) {
  if (ticket?.returnDeliveryMethod) return ticket.returnDeliveryMethod;
  if (ticket?.deliveryMethod === "Dijemput Kurir NexService") return "Antar Kurir NexService";
  if (ticket?.deliveryMethod === "Kirim via Ekspedisi") return "Kirim via Ekspedisi";
  return "Ambil di Tempat";
}

function getDefaultPaymentMethod(deliveryMethod, savedPayment) {
  if (savedPayment) {
    if (deliveryMethod === "Kirim via Ekspedisi" && savedPayment === "Tunai") return "Transfer";
    return savedPayment;
  }
  return SHIPPING_DELIVERIES.has(deliveryMethod) ? "Transfer" : "Tunai";
}

function buildServiceWaUrl(ticket, { customerName, customerPhone, delivery, address, paymentMethod, installmentTenor }) {
  const workLabel = ticket.diagnosisWork || ticket.complaint || "-";
  const qSvc = paymentMethod === "Cicilan" && installmentTenor ? calcInstallmentQuote(ticket.total, installmentTenor) : null;
  const payLabel = qSvc
    ? `Cicilan ${qSvc.months} Bulan (Bunga ${qSvc.rate}% · Total ${rupiah(qSvc.totalWithInterest)} · ${rupiah(qSvc.monthlyAmount)}/bulan)`
    : paymentMethod;
  const lines = [
    "Halo Customer Service NexService, saya telah menyetujui biaya servis dan ingin konfirmasi ongkir serta pembayaran berikut:",
    "",
    "*Detail Servis*",
    `- Kode Servis: #${ticket.code}`,
    `- Perangkat: ${ticket.unit}`,
    `- Diagnosa / Pekerjaan: ${workLabel}`,
    `- Biaya Servis: ${rupiah(ticket.total)}`,
    "- Biaya Pengiriman: Menunggu informasi dari Customer Service",
    `- Estimasi Total: ${rupiah(ticket.total)} + Biaya Pengiriman`,
    "",
    "*Pengantaran & Pembayaran*",
    `- Pengantaran Unit Selesai: ${delivery}`,
    ...(address ? [`- Alamat Pengiriman: ${address}`] : []),
    `- Metode Pembayaran: ${payLabel}`,
    "",
    "*Identitas Pelanggan*",
    `- Nama: ${customerName || "-"}`,
    `- No. WhatsApp: ${customerPhone || "-"}`,
    "",
    `Mohon informasi biaya pengiriman serta detail pembayaran ${payLabel} untuk servis #${ticket.code}. Terima kasih!`,
  ];
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
}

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

  const returnDeliveryMethod = t.return_delivery_method || "";
  const isShippingReturn = SHIPPING_DELIVERIES.has(returnDeliveryMethod);

  return {
    code: t.code,
    unit: t.unit_name,
    rawStatus: t.status,
    canDecide: Boolean(t.can_decide),
    customerName: t.customer_name || "",
    customerPhone: t.customer_phone || "",
    complaint: t.complaint || "",
    diagnosisWork: t.diagnosis_work || "",
    deliveryMethod: t.delivery_method || "Antar Sendiri ke Toko",
    pickupAddress: t.pickup_address || "",
    returnDeliveryMethod,
    returnAddress: t.return_address || "",
    preferredPaymentMethod: t.preferred_payment_method || "",
    installmentTenor: t.installment_tenor ? Number(t.installment_tenor) : null,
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
            ? isShippingReturn
              ? `Pembayaran selesai & unit diserahkan via ${returnDeliveryMethod}`
              : "Sudah dibayar di kasir & unit telah diserahkan"
            : t.status === "siap_diambil"
              ? isShippingReturn
                ? `Unit selesai — siap dikirim via ${returnDeliveryMethod} (${t.preferred_payment_method || "Transfer/QRIS"})`
                : "Unit selesai — silakan bayar di kasir & ambil di Jl. Braga No.50"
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

export default function Lacak({ store, user, initialQuery = "" }) {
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
  const [approvalError, setApprovalError] = useState("");
  const [deciding, setDeciding] = useState(false);
  const [returnDelivery, setReturnDelivery] = useState("Ambil di Tempat");
  const [returnAddress, setReturnAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Tunai");
  const [installmentTenor, setInstallmentTenor] = useState(3);
  const initializedTicketCodeRef = useRef("");
  const userSelectedRef = useRef(false);
  const prevInitialQueryRef = useRef(initialQuery);
  const lastAutoLoadedRef = useRef("");

  const { trackService, respondApproval, liveTick = 0 } = store;
  const fallbackAddress = store?.customerSummary?.profile?.address || user?.address || "";

  const syncApprovalDefaults = useCallback(
    (mapped) => {
      if (!mapped || mapped.code === initializedTicketCodeRef.current) return;
      const defDelivery = getDefaultReturnDelivery(mapped);
      const defPayment = getDefaultPaymentMethod(defDelivery, mapped.preferredPaymentMethod);
      const defAddr = mapped.returnAddress || mapped.pickupAddress || fallbackAddress;
      setReturnDelivery(defDelivery);
      setPaymentMethod(defPayment);
      setInstallmentTenor(mapped.installmentTenor || 3);
      setReturnAddress(defAddr);
      setApprovalError("");
      initializedTicketCodeRef.current = mapped.code;
    },
    [fallbackAddress],
  );

  const loadTicket = useCallback(
    async (searchText) => {
      const clean = searchText?.trim();
      if (!clean) return;
      setLoading(true);
      setNotFound(false);
      setSearchedQuery(clean);
      try {
        const ticket = await trackService(clean);
        const mapped = mapApiTicket(ticket);
        setCurrent(mapped);
        setActiveCode(ticket.code);
        syncApprovalDefaults(mapped);
      } catch {
        setCurrent(null);
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    },
    [trackService, syncApprovalDefaults],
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
        const mapped = mapApiTicket(ticket);
        setQuery(target);
        setCurrent(mapped);
        setActiveCode(ticket.code);
        setNotFound(false);
        syncApprovalDefaults(mapped);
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
  }, [initialQuery, defaultCode, trackService, syncApprovalDefaults]);

  const handleSearch = (e) => {
    e.preventDefault();
    userSelectedRef.current = true;
    setActionMsg("");
    setApprovalError("");
    loadTicket(query);
  };

  const pickSample = (code) => {
    userSelectedRef.current = true;
    setQuery(code);
    setActionMsg("");
    setApprovalError("");
    loadTicket(code);
  };

  const handleSelectReturnDelivery = (nextDelivery) => {
    setReturnDelivery(nextDelivery);
    setApprovalError("");
    const validPayments = getPaymentOptions(nextDelivery).map((p) => p.id);
    if (!validPayments.includes(paymentMethod)) {
      setPaymentMethod(validPayments[0]);
    } else if (SHIPPING_DELIVERIES.has(nextDelivery) && paymentMethod === "Tunai" && nextDelivery === "Kirim via Ekspedisi") {
      setPaymentMethod("Transfer");
    }
  };

  const isShippingSelected = SHIPPING_DELIVERIES.has(returnDelivery);
  const willRedirectToWa = isShippingSelected && WA_PAYMENT_METHODS.has(paymentMethod);
  const paymentOptions = getPaymentOptions(returnDelivery);

  const handleDecision = async (decision) => {
    if (!current || deciding) return;
    setApprovalError("");
    setActionMsg("");

    if (decision === "approve" && isShippingSelected && returnAddress.trim().length < 5) {
      setApprovalError("Mohon isi alamat pengiriman lengkap terlebih dahulu.");
      return;
    }

    setDeciding(true);
    try {
      const res = await respondApproval(
        current.code,
        decision,
        decision === "approve"
          ? {
              returnDeliveryMethod: returnDelivery,
              returnAddress: isShippingSelected ? returnAddress.trim() : "",
              paymentMethod,
              ...(paymentMethod === "Cicilan" ? { installmentTenor } : {}),
            }
          : {},
      );
      const updated = res?.ticket ? mapApiTicket(res.ticket) : current;
      if (res?.ticket) {
        setCurrent(updated);
      }
      setActionMsg(
        res?.message ||
          (decision === "approve"
            ? "Terima kasih! Biaya disetujui, teknisi akan segera mengerjakan unit kamu."
            : "Perbaikan ditolak. Unit dapat diambil kembali tanpa biaya pengecekan."),
      );

      if (decision === "approve" && willRedirectToWa) {
        const waUrl = buildServiceWaUrl(updated, {
          customerName: updated.customerName || user?.name || "",
          customerPhone: updated.customerPhone || user?.phone || "",
          delivery: returnDelivery,
          address: returnAddress.trim(),
          paymentMethod,
          installmentTenor: paymentMethod === "Cicilan" ? installmentTenor : null,
        });
        const opened = window.open(waUrl, "_blank", "noopener,noreferrer");
        if (!opened) {
          window.location.assign(waUrl);
        }
      }
    } catch (err) {
      setApprovalError(err.message || "Gagal menyimpan keputusan.");
    } finally {
      setDeciding(false);
    }
  };

  const savedIsShipping = SHIPPING_DELIVERIES.has(current?.returnDeliveryMethod || "");
  const savedNeedsWa =
    savedIsShipping && WA_PAYMENT_METHODS.has(current?.preferredPaymentMethod || "");
  const savedWaUrl =
    current && savedIsShipping
      ? buildServiceWaUrl(current, {
          customerName: current.customerName || user?.name || "",
          customerPhone: current.customerPhone || user?.phone || "",
          delivery: current.returnDeliveryMethod,
          address: current.returnAddress || current.pickupAddress || "",
          paymentMethod: current.preferredPaymentMethod || "Transfer",
          installmentTenor: current.installmentTenor || null,
        })
      : "";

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
                {!(current.status === "approval" && current.canDecide && isShippingSelected) && (
                  <div className="lacak-cost-total">
                    <dt>{savedIsShipping ? "Estimasi Total" : "Total Biaya Final"}</dt>
                    <dd>
                      {current.total > 0
                        ? savedIsShipping
                          ? `${rupiah(current.total)} + Ongkir`
                          : rupiah(current.total)
                        : "Menunggu Cek"}
                    </dd>
                  </div>
                )}
              </dl>

              <p className="lacak-warranty">
                Garansi servis 30 hari berlaku setelah unit diambil. Kamu bisa menolak tanpa biaya pengecekan.
              </p>

              {current.status === "approval" && current.canDecide && (
                <div className="lacak-approval-box">
                  <div className="lacak-approval-section">
                    <span className="pdetail-order-label">Pengantaran Unit Setelah Selesai</span>
                    <div className="lacak-delivery-list">
                      {RETURN_DELIVERY_OPTIONS.map(({ id, title, desc, icon: Icon }) => {
                        const active = returnDelivery === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            disabled={deciding}
                            onClick={() => handleSelectReturnDelivery(id)}
                            className={`lacak-delivery-btn ${active ? "lacak-delivery-btn--active" : ""}`}
                          >
                            <span className="lacak-delivery-btn__icon">
                              <Icon />
                            </span>
                            <span className="lacak-delivery-btn__text">
                              <strong>{title}</strong>
                              <span>{desc}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {isShippingSelected && (
                    <label className="pdetail-order-label">
                      Alamat Pengiriman Lengkap ({returnDelivery})
                      <textarea
                        required
                        rows={2}
                        disabled={deciding}
                        value={returnAddress}
                        onChange={(e) => {
                          setReturnAddress(e.target.value);
                          setApprovalError("");
                        }}
                        placeholder="Jalan, nomor rumah, RT/RW, kecamatan, patokan..."
                        className="pdetail-order-input"
                      />
                    </label>
                  )}

                  <div className="lacak-approval-section">
                    <span className="pdetail-order-label">Metode Pembayaran</span>
                    <div className="produk-chips">
                      {paymentOptions.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={deciding}
                          onClick={() => {
                            setPaymentMethod(opt.id);
                            setApprovalError("");
                          }}
                          className={`produk-chip produk-chip--bordered ${
                            paymentMethod === opt.id ? "produk-chip--active" : ""
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {paymentMethod === "Cicilan" && current.total > 0 && (() => {
                    const qCur = calcInstallmentQuote(current.total, installmentTenor);
                    return (
                      <div className="lacak-approval-section">
                        <span className="pdetail-order-label">Pilih Tenor Cicilan (Otomatis Sinkron Biaya + Bunga)</span>
                        <div className="produk-chips">
                          {INSTALLMENT_TENORS.map(({ months, rate }) => {
                            const qOpt = calcInstallmentQuote(current.total, months);
                            return (
                              <button
                                key={months}
                                type="button"
                                disabled={deciding}
                                onClick={() => setInstallmentTenor(months)}
                                className={`produk-chip produk-chip--bordered ${
                                  installmentTenor === months ? "produk-chip--active" : ""
                                }`}
                              >
                                {months} Bln ({rate}%) · {rupiah(qOpt.monthlyAmount)}/bln
                              </button>
                            );
                          })}
                        </div>
                        <p className="pdetail-order-total__note">
                          Pokok {rupiah(qCur.principal)} + Bunga {qCur.rate}% ({rupiah(qCur.interestAmount)}) = {rupiah(qCur.totalWithInterest)} ({rupiah(qCur.monthlyAmount)}/bulan × {qCur.months} bln). Jadwal cicilan otomatis muncul di menu Akun &rarr; Jadwal Cicilan saat serah terima di kasir.
                        </p>
                      </div>
                    );
                  })()}

                  {isShippingSelected && (
                    <div className="pdetail-order-total pdetail-order-total--stacked">
                      <div className="pdetail-order-total__row">
                        <span>Biaya Servis</span>
                        <strong>{rupiah(current.total)}</strong>
                      </div>
                      <div className="pdetail-order-total__row pdetail-order-total__row--sub">
                        <span>Biaya Pengiriman ({returnDelivery})</span>
                        <span>Diinfokan via WhatsApp</span>
                      </div>
                      <div className="pdetail-order-total__row pdetail-order-total__row--est">
                        <span>Estimasi Total</span>
                        <strong>{rupiah(current.total)} + Ongkir</strong>
                      </div>
                      <p className="pdetail-order-total__note">
                        Total akhir belum mutlak karena biaya pengiriman ditentukan melalui layanan WhatsApp sesuai alamat Anda.
                        {willRedirectToWa
                          ? ` Karena Anda memilih ${paymentMethod}, setelah menyetujui biaya Anda akan langsung diarahkan ke WhatsApp Customer Service.`
                          : ""}
                      </p>
                    </div>
                  )}

                  {approvalError && (
                    <p role="alert" className="booking-error">
                      {approvalError}
                    </p>
                  )}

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
                      {deciding
                        ? "Memproses..."
                        : willRedirectToWa
                          ? "Setujui & Lanjut ke WA"
                          : "Setujui Biaya"}
                    </button>
                  </div>
                </div>
              )}

              {current.status === "approval" && !current.canDecide && (
                <p className="lacak-action-msg">
                  Persetujuan biaya hanya dapat dilakukan oleh akun pemilik unit ini (atau secara lisan di toko untuk servis walk-in).
                </p>
              )}

              {current.status !== "approval" && current.returnDeliveryMethod && (
                <div className="lacak-delivery-summary">
                  <div className="lacak-delivery-summary__row">
                    <span>Pengantaran Selesai</span>
                    <strong>{current.returnDeliveryMethod}</strong>
                  </div>
                  {current.returnAddress && (
                    <div className="lacak-delivery-summary__row">
                      <span>Alamat Kirim</span>
                      <strong>{current.returnAddress}</strong>
                    </div>
                  )}
                  {current.preferredPaymentMethod && (
                    <div className="lacak-delivery-summary__row">
                      <span>Metode Pembayaran</span>
                      <strong>
                        {current.preferredPaymentMethod}
                        {current.preferredPaymentMethod === "Cicilan" && current.installmentTenor
                          ? (() => {
                              const qs = calcInstallmentQuote(current.total, current.installmentTenor);
                              return ` ${qs.months} Bln (Bunga ${qs.rate}% · ${rupiah(qs.monthlyAmount)}/bln)`;
                            })()
                          : ""}
                      </strong>
                    </div>
                  )}
                  {savedIsShipping && (current.rawStatus === "dikerjakan" || current.rawStatus === "siap_diambil") && (
                    <p className="pdetail-order-total__note">
                      Total akhir belum mutlak (+ biaya pengiriman ditentukan via WhatsApp Customer Service).
                    </p>
                  )}
                  {savedIsShipping && (current.rawStatus === "dikerjakan" || current.rawStatus === "siap_diambil") && savedWaUrl && (
                    <a
                      href={savedWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="lacak-wa-btn"
                    >
                      <MessageSquareText />
                      {savedNeedsWa
                        ? `Lanjut ke WhatsApp (${current.preferredPaymentMethod} & Ongkir)`
                        : "Konfirmasi Ongkir via WhatsApp"}
                    </a>
                  )}
                </div>
              )}

              {current.status === "ready" && (
                <div className="lacak-ready-banner">
                  <CheckCircle2 />
                  <span>
                    {current.rawStatus === "diambil"
                      ? savedIsShipping
                        ? `Pembayaran selesai dan unit telah dikirim via ${current.returnDeliveryMethod}. Garansi servis 30 hari aktif.`
                        : "Pembayaran di kasir selesai dan unit telah diserahkan. Garansi servis 30 hari aktif."
                      : savedIsShipping
                        ? `Unit sudah selesai! Menunggu konfirmasi ongkir & pembayaran (${current.preferredPaymentMethod || "Transfer/QRIS"}) untuk pengantaran via ${current.returnDeliveryMethod}.`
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
