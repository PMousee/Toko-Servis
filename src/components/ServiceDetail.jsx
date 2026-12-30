import { useEffect, useRef, useState } from "react";
import { Camera, Check, X } from "lucide-react";
import { serviceSteps, technicians as fallbackTechs } from "../data.js";

function toWaPhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
}

const RETURN_DELIVERY_OPTIONS = [
  "Ambil di Tempat",
  "Antar Kurir NexService",
  "Kirim via Ekspedisi",
];

function getWalkInPaymentOptions(deliveryMethod) {
  if (deliveryMethod === "Kirim via Ekspedisi") return ["Transfer", "QRIS"];
  if (deliveryMethod === "Antar Kurir NexService") return ["Transfer", "QRIS", "Tunai"];
  return ["Tunai", "Transfer", "QRIS"];
}

export default function ServiceDetail({
  item,
  technicians = fallbackTechs,
  onClose,
  onStep,
  onUploadPhoto,
  onReject,
  onSendToKasir,
  onCreateAccount,
}) {
  const ref = useRef(null);
  const techList = technicians?.length ? technicians : fallbackTechs;
  const initialReturnDelivery = item?.detail?.returnDeliveryMethod || "Ambil di Tempat";
  const initialIsShipping =
    initialReturnDelivery === "Antar Kurir NexService" || initialReturnDelivery === "Kirim via Ekspedisi";
  const initialPayment =
    item?.detail?.preferredPaymentMethod || (initialIsShipping ? "Transfer" : "Tunai");

  const [message, setMessage] = useState("");
  const [tech, setTech] = useState(techList[0]);
  const [work, setWork] = useState(item?.detail?.work && item.detail.work !== "-" ? item.detail.work : "");
  const [cost, setCost] = useState(item?.detail?.costNumber ? String(item.detail.costNumber) : "");
  const [returnDelivery, setReturnDelivery] = useState(initialReturnDelivery);
  const [returnAddress, setReturnAddress] = useState(
    item?.detail?.returnAddress || item?.detail?.pickupAddress || "",
  );
  const [paymentMethod, setPaymentMethod] = useState(initialPayment);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoNote, setPhotoNote] = useState(item?.detail?.photoNote || "");
  const [savingPhoto, setSavingPhoto] = useState(false);
  const [confirmReject, setConfirmReject] = useState(false);
  const [busy, setBusy] = useState(false);

  const isReturnShipping =
    returnDelivery === "Antar Kurir NexService" || returnDelivery === "Kirim via Ekspedisi";
  const walkInPaymentOptions = getWalkInPaymentOptions(returnDelivery);

  const handleReturnDeliveryChange = (nextDelivery) => {
    setReturnDelivery(nextDelivery);
    setMessage("");
    const opts = getWalkInPaymentOptions(nextDelivery);
    if (!opts.includes(paymentMethod)) {
      setPaymentMethod(opts[0]);
    }
  };

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const { detail, step } = item;
  const isWalkIn = (item.channel || "walk_in") === "walk_in";
  const hasAccount = Boolean(item.hasCustomerAccount);
  const shownPhoto = photoPreview || detail.photo || "";
  const hasPhotoChanges =
    Boolean(photoFile) || photoNote.trim() !== (detail.photoNote || "").trim();

  const resolvePendingPhotoPatch = async () => {
    const patch = {};
    if (photoFile && onUploadPhoto) {
      const uploadedUrl = await onUploadPhoto(photoFile);
      patch.photoUrl = uploadedUrl;
      if (photoPreview.startsWith("blob:")) URL.revokeObjectURL(photoPreview);
      setPhotoFile(null);
      setPhotoPreview("");
    }
    if (photoNote.trim() !== (detail.photoNote || "").trim()) {
      patch.photoNote = photoNote.trim();
    }
    return patch;
  };

  const handleSavePhoto = async () => {
    if (savingPhoto || busy || !hasPhotoChanges) return;
    setSavingPhoto(true);
    setMessage("");
    try {
      const photoPatch = await resolvePendingPhotoPatch();
      if (Object.keys(photoPatch).length > 0) {
        await onStep(null, photoPatch);
        setMessage("Foto & catatan kondisi unit berhasil disimpan dan langsung terlihat oleh pelanggan.");
      }
    } catch (err) {
      setMessage(err.message || "Gagal mengunggah foto kondisi unit.");
    } finally {
      setSavingPhoto(false);
    }
  };

  const runAction = async (fn, successMsg = "") => {
    if (busy || savingPhoto) return;
    setBusy(true);
    setMessage("");
    try {
      await fn();
      if (successMsg) setMessage(successMsg);
    } catch (err) {
      setMessage(err.message || "Gagal memperbarui status servis.");
    } finally {
      setBusy(false);
    }
  };

  const openWhatsApp = (text) => {
    const wa = toWaPhone(detail.phone);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    if (wa) {
      window.open(`https://wa.me/${wa}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
      setMessage("Pesan WhatsApp dibuka dan disalin ke clipboard.");
    } else {
      setMessage(`Nomor WhatsApp pelanggan belum tercatat. Pesan disalin: "${text}"`);
    }
  };

  const actions = {
    0: [[
      "Mulai Pengecekan",
      "primary full",
      () =>
        runAction(async () => {
          const photoPatch = await resolvePendingPhotoPatch();
          await onStep(1, { technician: tech, ...photoPatch });
        }, "Pengecekan dimulai."),
    ]],
    1: [[
      "Kirim persetujuan ke pelanggan",
      "primary full",
      () => {
        if (!work.trim() || Number(cost) <= 0) {
          return setMessage("Isi hasil diagnosis dan biaya dulu.");
        }
        return runAction(async () => {
          const photoPatch = await resolvePendingPhotoPatch();
          await onStep(2, { work: work.trim(), cost: Number(cost), ...photoPatch });
        }, "Estimasi biaya berhasil dikirim untuk persetujuan pelanggan.");
      },
    ]],
    2: isWalkIn
      ? confirmReject
        ? [
            [
              "Ya, Batalkan Servis",
              "danger",
              () =>
                runAction(async () => {
                  if (onReject) {
                    await onReject();
                  } else {
                    await onStep(6, { note: "Pelanggan (datang ke toko) menolak biaya perbaikan" });
                  }
                  onClose();
                }),
            ],
            ["Batal", "secondary", () => setConfirmReject(false)],
          ]
        : [
            [
              "Pelanggan Setuju",
              "primary",
              () => {
                if (isReturnShipping && returnAddress.trim().length < 5) {
                  return setMessage("Isi alamat pengiriman unit selesai terlebih dahulu.");
                }
                return runAction(
                  () =>
                    onStep(3, {
                      returnDeliveryMethod: returnDelivery,
                      returnAddress: isReturnShipping ? returnAddress.trim() : "",
                      paymentMethod,
                      note: `Pelanggan (datang ke toko) menyetujui biaya perbaikan (${returnDelivery} · ${paymentMethod})`,
                    }),
                  `Biaya disetujui (${returnDelivery} · ${paymentMethod}). Unit mulai dikerjakan.`,
                );
              },
            ],
            ["Pelanggan Tolak", "danger", () => setConfirmReject(true)],
            [
              "Kirim Pengingat WA",
              "secondary full",
              () =>
                openWhatsApp(
                  isReturnShipping
                    ? `Halo ${item.customer}, hasil pengecekan servis ${item.code} (${item.unit}): ${detail.work}. Estimasi biaya servis ${detail.cost} + ongkir (${returnDelivery} · ${paymentMethod}) ke alamat ${returnAddress.trim() || "-"}. Mohon konfirmasi apakah disetujui untuk dikerjakan.`
                    : `Halo ${item.customer}, hasil pengecekan servis ${item.code} (${item.unit}): ${detail.work}. Estimasi biaya ${detail.cost}. Mohon konfirmasi apakah disetujui untuk dikerjakan.`,
                ),
            ],
          ]
      : [
          [
            "Kirim Pengingat",
            "secondary full",
            () =>
              openWhatsApp(
                `Halo ${item.customer}, mengingatkan untuk persetujuan biaya servis ${item.code} (${item.unit}) sebesar ${detail.cost} di aplikasi NexService.`,
              ),
          ],
        ],
    3: [["Tandai Selesai", "primary full", () => runAction(() => onStep(4), "Unit ditandai siap diambil.")]],
    4: [
      [
        "Hubungi Pelanggan",
        onSendToKasir ? "secondary" : "secondary full",
        () => {
          const isShipping =
            detail.returnDeliveryMethod === "Antar Kurir NexService" ||
            detail.returnDeliveryMethod === "Kirim via Ekspedisi";
          const readyMsg = isShipping
            ? `Halo ${item.customer}, unit ${item.unit} (${item.code}) sudah selesai diperbaiki. Sesuai pilihan pengantaran via ${detail.returnDeliveryMethod} (${detail.preferredPaymentMethod || "Transfer/QRIS"}) ke alamat: ${detail.returnAddress || "-"}, biaya servis ${detail.cost} (+ ongkir). Mohon konfirmasi pengiriman & pembayaran ya.`
            : `Halo ${item.customer}, unit ${item.unit} (${item.code}) sudah selesai diperbaiki dan siap diambil. Silakan bayar di kasir NexService, Jl. Braga No.50. Total tagihan: ${detail.cost}.`;
          return openWhatsApp(readyMsg);
        },
      ],
      ...(onSendToKasir ? [["Serahkan di Kasir", "primary", () => onSendToKasir(item.code)]] : []),
    ],
  }[step] || [];

  const rows = step < 2
    ? []
    : step === 4
      ? [["Tagihan", detail.cost], ["Garansi Servis", "30 hari sejak diserahkan"]]
      : [["Pekerjaan", detail.work], ["Biaya", detail.cost]];

  const infoRows = [
    [
      "Sumber",
      !isWalkIn
        ? "Booking Online"
        : hasAccount
          ? "Datang ke Toko (Terintegrasi Akun)"
          : "Datang ke Toko (Belum Punya Akun)",
    ],
    ["Keluhan", detail.complaint],
    ...(detail.deliveryMethod && detail.deliveryMethod !== "Antar Sendiri ke Toko"
      ? [["Masuk Unit", detail.deliveryMethod]]
      : []),
    ...(detail.pickupAddress ? [["Alamat Jemput", detail.pickupAddress]] : []),
    ...(detail.returnDeliveryMethod ? [["Pengantaran Selesai", detail.returnDeliveryMethod]] : []),
    ...(detail.returnAddress ? [["Alamat Kirim", detail.returnAddress]] : []),
    ...(detail.preferredPaymentMethod ? [["Metode Bayar", detail.preferredPaymentMethod]] : []),
    ...(detail.customerNote ? [["Catatan", detail.customerNote]] : []),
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
              <div className="service-dialog__photo-head">
                <p className="service-dialog__photo-label">Foto kondisi unit</p>
                {onUploadPhoto && step <= 4 && (
                  <label className="service-dialog__photo-upload-btn">
                    <Camera size={14} />
                    <span>{shownPhoto ? "Ganti Foto" : "Upload Foto"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={busy || savingPhoto}
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          if (photoPreview.startsWith("blob:")) URL.revokeObjectURL(photoPreview);
                          setPhotoFile(file);
                          setPhotoPreview(URL.createObjectURL(file));
                          setMessage("");
                        }
                        e.target.value = "";
                      }}
                    />
                  </label>
                )}
              </div>
              <div className="service-dialog__photo">
                {shownPhoto
                  ? <img src={shownPhoto} alt={`Foto ${item.unit}`} />
                  : <span className="service-dialog__photo-empty">Belum ada foto (opsional)</span>}
              </div>
              {onUploadPhoto && step <= 4 && (
                <div className="service-dialog__photo-tools">
                  <input
                    value={photoNote}
                    disabled={busy || savingPhoto}
                    onChange={(e) => setPhotoNote(e.target.value)}
                    placeholder="Catatan kondisi fisik (opsional, mis. layar retak kanan atas)"
                    className="service-dialog__input"
                  />
                  {hasPhotoChanges && (
                    <button
                      type="button"
                      disabled={busy || savingPhoto}
                      onClick={handleSavePhoto}
                      className="service-dialog__action-btn service-dialog__action-btn--secondary service-dialog__action-btn--full"
                    >
                      {savingPhoto ? "Mengunggah foto..." : "Simpan Foto & Catatan ke Pelanggan"}
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>

          <section className="service-dialog__col">
            <div className="service-dialog__box service-dialog__box--progress">
              <div className="service-dialog__progress-head">
                <h3 className="service-dialog__progress-title">Progress servis</h3>
                <span className="service-dialog__step-badge">
                  Tahap {Math.min(step + 1, serviceSteps.length)}/{serviceSteps.length}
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
                <select value={tech} disabled={busy} onChange={(e) => setTech(e.target.value)} className="service-dialog__select">
                  {techList.map((t) => <option key={t}>{t}</option>)}
                </select>
              </label>
            )}

            {step === 1 && (
              <div className="service-dialog__form-group">
                <label className="service-dialog__label">Hasil diagnosis
                  <textarea
                    value={work}
                    disabled={busy}
                    onChange={(e) => setWork(e.target.value)}
                    placeholder="Contoh: LCD rusak, kabel flex robek"
                    className="service-dialog__input service-dialog__textarea"
                  />
                </label>
                <label className="service-dialog__label">Biaya perbaikan (Rp)
                  <input
                    inputMode="numeric"
                    value={cost}
                    disabled={busy}
                    onChange={(e) => setCost(e.target.value.replace(/\D/g, ""))}
                    placeholder="450000"
                    className="service-dialog__input"
                  />
                </label>
                {!shownPhoto && (
                  <p className="service-dialog__sub">
                    Opsional: unggah foto kondisi unit di sebelah kiri agar pelanggan melihat bukti fisik di halaman Lacak Servis.
                  </p>
                )}
              </div>
            )}

            {step === 2 && isWalkIn && !confirmReject && (
              <div className="service-dialog__form-group">
                <label className="service-dialog__label">
                  Pengambilan unit setelah selesai
                  <select
                    value={returnDelivery}
                    disabled={busy}
                    onChange={(e) => handleReturnDeliveryChange(e.target.value)}
                    className="service-dialog__select"
                  >
                    {RETURN_DELIVERY_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </label>
                {isReturnShipping && (
                  <label className="service-dialog__label">
                    Alamat pengiriman ({returnDelivery})
                    <textarea
                      value={returnAddress}
                      disabled={busy}
                      onChange={(e) => setReturnAddress(e.target.value)}
                      placeholder="Jalan, nomor rumah, RT/RW, kecamatan, patokan..."
                      className="service-dialog__input service-dialog__textarea"
                    />
                  </label>
                )}
                <label className="service-dialog__label">
                  Metode pembayaran
                  <select
                    value={paymentMethod}
                    disabled={busy}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="service-dialog__select"
                  >
                    {walkInPaymentOptions.map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </label>
                {isReturnShipping && (
                  <p className="service-dialog__sub">
                    Estimasi akhir: {detail.cost} + Ongkir (diinfokan via WhatsApp).
                  </p>
                )}
              </div>
            )}

            {step === 2 && (
              <p className="service-dialog__sub">
                {isWalkIn
                  ? confirmReject
                    ? "Yakin pelanggan menolak biaya perbaikan? Tiket akan dibatalkan dan dikeluarkan dari antrian aktif."
                    : hasAccount
                      ? "Servis datang ke toko (sudah terintegrasi akun): pelanggan dapat menyetujui di aplikasi, atau catat persetujuan lisan di bawah."
                      : "Pelanggan datang ke toko (belum punya akun): konfirmasi biaya secara lisan atau via WhatsApp, lalu catat keputusan pelanggan di bawah."
                  : "Booking servis online: keputusan setuju atau tolak otomatis dilakukan langsung oleh pelanggan di halaman Lacak Servis."}
              </p>
            )}

            {isWalkIn && !hasAccount && onCreateAccount && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onCreateAccount(item)}
                className="service-dialog__action-btn service-dialog__action-btn--secondary service-dialog__action-btn--full"
              >
                Buatkan Akun Aplikasi untuk Pelanggan Ini
              </button>
            )}

            {step === 4 && !onSendToKasir && (
              <p className="service-dialog__sub">
                Unit sudah masuk ke daftar Servis di Kasir untuk proses pembayaran &amp; serah terima.
              </p>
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
                  <button
                    key={label}
                    type="button"
                    disabled={busy}
                    onClick={onClick}
                    className={`service-dialog__action-btn ${variant} ${full}`}
                  >
                    {busy ? "Memproses..." : label}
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
