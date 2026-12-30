import { useState } from "react";
import {
  Award,
  Camera,
  CheckCircle2,
  Laptop,
  ShieldCheck,
  Smartphone,
  Store,
  Truck,
  Package,
} from "lucide-react";

const DEFAULT_ISSUES = {
  HP: [
    { id: "layar", label: "Layar Pecah", price: 450000 },
    { id: "baterai", label: "Baterai Drop", price: 250000 },
    { id: "port", label: "Port Charger Rusak", price: 200000 },
    { id: "software", label: "Lemot / Error Software", price: 200000 },
    { id: "mati", label: "Kerusakan yang belum teridentifikasi", price: 0 },
  ],
  Laptop: [
    { id: "layar", label: "Layar Pecah", price: 900000 },
    { id: "baterai", label: "Baterai Drop", price: 450000 },
    { id: "keyboard", label: "Keyboard Rusak", price: 350000 },
    { id: "panas", label: "Panas & Kipas Berisik", price: 200000 },
    { id: "software", label: "Lemot / Install Ulang", price: 100000 },
    { id: "mati", label: "Kerusakan yang belum teridentifikasi", price: 0 },
  ],
};

const DELIVERY_OPTIONS = [
  {
    id: "Antar Sendiri ke Toko",
    title: "Antar Sendiri ke Toko",
    desc: "Datang langsung ke NexService, Jl. Braga No.50.",
    icon: Store,
  },
  {
    id: "Dijemput Kurir NexService",
    title: "Dijemput Kurir NexService",
    desc: "Tim kami jemput unit langsung ke alamat kamu.",
    icon: Truck,
  },
  {
    id: "Kirim via Ekspedisi",
    title: "Kirim via Ekspedisi",
    desc: "Kirim pakai ojek online atau paket dengan packing aman.",
    icon: Package,
  },
];

const RETURN_DELIVERY_OPTIONS = [
  {
    id: "Ambil di Tempat",
    title: "Ambil di Tempat",
    desc: "Ambil langsung unit di NexService, Jl. Braga No.50.",
    icon: Store,
  },
  {
    id: "Antar Kurir NexService",
    title: "Diantar Kurir NexService",
    desc: "Unit selesai diantar kurir kami ke alamat kamu (+ ongkir via WA).",
    icon: Truck,
  },
  {
    id: "Kirim via Ekspedisi",
    title: "Dikirim via Ekspedisi",
    desc: "Unit selesai dikirim via ekspedisi dengan packing aman (+ ongkir via WA).",
    icon: Package,
  },
];

const SHIPPING_RETURNS = new Set(["Antar Kurir NexService", "Kirim via Ekspedisi"]);

const WHY_ITEMS = [
  [ShieldCheck, "Tanpa DP & Bisa Tolak", "Biaya pengecekan gratis jika kamu menolak perbaikan."],
  [Camera, "Foto Kondisi Awal", "Setiap unit difoto saat masuk meja teknisi."],
  [Award, "Garansi Servis 30 Hari", "Sparepart Original atau OEM tertulis jelas."],
];

const rupiah = (n) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;

export default function BookingService({ store, user, onTrack, onHome }) {
  const [step, setStep] = useState(1);
  const [device, setDevice] = useState("HP");
  const [model, setModel] = useState("");
  const [selectedIssues, setSelectedIssues] = useState([]);
  const [otherIssue, setOtherIssue] = useState("");
  const [delivery, setDelivery] = useState(DELIVERY_OPTIONS[0].id);
  const [address, setAddress] = useState(store?.customerSummary?.profile?.address || user?.address || "");
  const [returnDelivery, setReturnDelivery] = useState(RETURN_DELIVERY_OPTIONS[0].id);
  const [returnAddress, setReturnAddress] = useState(store?.customerSummary?.profile?.address || user?.address || "");
  const [returnAddrTouched, setReturnAddrTouched] = useState(false);
  const [schedule, setSchedule] = useState("");
  const [customerName, setCustomerName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [note, setNote] = useState("");
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [createdCode, setCreatedCode] = useState("");

  const catalogIssues = store?.customerSummary?.servicePrices?.[device];
  const issueList = catalogIssues?.length ? catalogIssues : DEFAULT_ISSUES[device];
  const pickedObjects = issueList.filter((i) => selectedIssues.includes(i.id));
  const hasCheckFirst = pickedObjects.some((i) => i.price === 0);
  const estimateTotal = pickedObjects.reduce((sum, i) => sum + i.price, 0);

  const estimateLabel = (() => {
    if (pickedObjects.length === 0) return "Pilih keluhan untuk melihat perkiraan";
    if (estimateTotal > 0 && hasCheckFirst) return `Mulai ${rupiah(estimateTotal)} (+ cek dulu)`;
    if (estimateTotal > 0) return `Mulai ${rupiah(estimateTotal)}`;
    return "Cek Dulu oleh Teknisi";
  })();

  const toggleIssue = (id) => {
    setError("");
    setSelectedIssues((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const changeDevice = (next) => {
    setDevice(next);
    setSelectedIssues([]);
    setError("");
  };

  const isReturnShipping = SHIPPING_RETURNS.has(returnDelivery);
  const effectiveReturnAddress =
    returnAddrTouched || delivery !== "Dijemput Kurir NexService"
      ? returnAddress
      : returnAddress || address;

  const nextStep = () => {
    setError("");
    if (step === 1 && !model.trim()) {
      return setError("Isi merek dan model perangkat dulu.");
    }
    if (step === 2 && selectedIssues.length === 0 && !otherIssue.trim()) {
      return setError("Pilih minimal satu masalah atau tulis keluhan lainnya.");
    }
    if (step === 3 && delivery === "Dijemput Kurir NexService" && address.trim().length < 5) {
      return setError("Isi alamat penjemputan lengkap dulu.");
    }
    if (step === 3 && isReturnShipping && effectiveReturnAddress.trim().length < 5) {
      return setError("Isi alamat pengiriman unit setelah selesai dulu.");
    }
    setStep((s) => Math.min(4, s + 1));
  };

  const submitBooking = async (e) => {
    e.preventDefault();
    if (step < 4) {
      nextStep();
      return;
    }
    if (submitting) return;
    setError("");
    if (!customerName.trim() || !phone.trim()) {
      return setError("Nama lengkap dan nomor WhatsApp wajib diisi.");
    }

    const complaintText = [
      ...pickedObjects.map((i) => i.label),
      otherIssue.trim(),
    ]
      .filter(Boolean)
      .join(", ");

    setSubmitting(true);
    try {
      let uploadedPhotoUrl = "";
      if (photoFile) {
        uploadedPhotoUrl = await store.uploadServicePhoto(photoFile);
      }
      const res = await store.createService({
        customer_name: customerName.trim(),
        customer_phone: phone.trim(),
        device_type: device,
        unit_name: model.trim(),
        complaint: complaintText,
        delivery_method: delivery,
        pickup_address: address.trim(),
        return_delivery_method: returnDelivery,
        return_address: isReturnShipping ? effectiveReturnAddress.trim() : "",
        scheduled_date: schedule || null,
        customer_note: note.trim(),
        estimated_cost: estimateTotal,
        ...(uploadedPhotoUrl
          ? {
              photo_url: uploadedPhotoUrl,
              photo_note: "Foto kondisi awal diunggah pelanggan saat booking online.",
            }
          : {}),
      });
      setCreatedCode(res.code || res.ticket?.code || "SRV");
    } catch (err) {
      setError(err.message || "Gagal mengirim booking servis.");
    } finally {
      setSubmitting(false);
    }
  };

  const progress = createdCode ? 100 : (step / 4) * 100;

  return (
    <main className="booking-main">
      <div className="booking-top">
        <div className="booking-top__row">
          <h1 className="booking-title">Booking Service</h1>
          <p className="booking-step-text">
            {createdCode ? "Booking Berhasil" : `Langkah ${step} dari 4`}
          </p>
        </div>
        <div className="booking-progress" aria-hidden="true">
          <div className="booking-progress__fill" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="booking-layout">
        <section className="booking-card">
          {createdCode ? (
            <div className="booking-success">
              <CheckCircle2 className="booking-success__icon" />
              <h2 className="booking-success__title">Booking Servis Berhasil!</h2>
              <p className="booking-success__desc">
                Simpan kode servis kamu untuk memantau status pengerjaan.
              </p>
              <div className="booking-success__code">{createdCode}</div>
              <dl className="booking-summary">
                <div className="booking-summary__row">
                  <dt>Perangkat</dt>
                  <dd>{device} — {model}</dd>
                </div>
                <div className="booking-summary__row">
                  <dt>Masalah</dt>
                  <dd>{[...pickedObjects.map((i) => i.label), otherIssue.trim()].filter(Boolean).join(", ")}</dd>
                </div>
                <div className="booking-summary__row">
                  <dt>Perkiraan Biaya</dt>
                  <dd>{estimateLabel}</dd>
                </div>
                <div className="booking-summary__row">
                  <dt>Cara Unit Masuk</dt>
                  <dd>{delivery}{schedule ? ` (${schedule})` : ""}</dd>
                </div>
                <div className="booking-summary__row">
                  <dt>Pengambilan Selesai</dt>
                  <dd>
                    {returnDelivery}
                    {isReturnShipping && effectiveReturnAddress.trim() ? ` — ${effectiveReturnAddress.trim()}` : ""}
                  </dd>
                </div>
                <div className="booking-summary__row">
                  <dt>Atas Nama</dt>
                  <dd>{customerName} · {phone}</dd>
                </div>
              </dl>
              <div className="booking-actions booking-actions--center">
                <button type="button" onClick={() => onTrack(createdCode)} className="booking-btn booking-btn--ghost">
                  Lacak Servis
                </button>
                <button type="button" onClick={onHome} className="booking-btn booking-btn--primary">
                  Kembali ke Beranda
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={submitBooking} className="booking-form">
              {step === 1 && (
                <>
                  <h2 className="booking-card__title">Perangkat apa yang bermasalah?</h2>
                  <div className="booking-device-tabs">
                    {[
                      ["HP", Smartphone],
                      ["Laptop", Laptop],
                    ].map(([label, Icon]) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => changeDevice(label)}
                        className={`booking-device-btn ${device === label ? "booking-device-btn--active" : ""}`}
                      >
                        <Icon className="booking-device-btn__icon" />
                        {label}
                      </button>
                    ))}
                  </div>
                  <label className="booking-label">
                    Merek Dan Model
                    <input
                      value={model}
                      onChange={(e) => {
                        setModel(e.target.value);
                        setError("");
                      }}
                      placeholder={device === "HP" ? "iPhone 13 Pro Max" : "Lenovo LOQ 15"}
                      className="booking-input"
                    />
                  </label>
                  <label className="booking-label">
                    Foto Kondisi Awal Unit (Opsional)
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 5 * 1024 * 1024) {
                          setError("Ukuran foto maksimal 5 MB.");
                          return;
                        }
                        setPhotoFile(file);
                        setPhotoPreview(URL.createObjectURL(file));
                        setError("");
                      }}
                      className="booking-input"
                    />
                    <span className="pdetail-order-total__note">
                      Foto ini otomatis tersinkron ke meja teknisi &amp; halaman Lacak Servis kamu.
                    </span>
                  </label>
                  {photoPreview && (
                    <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                      <img
                        src={photoPreview}
                        alt="Preview kondisi awal unit"
                        style={{ width: 76, height: 76, objectFit: "cover", borderRadius: 10, border: "1px solid #d5e2ee" }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoFile(null);
                          setPhotoPreview("");
                        }}
                        className="booking-btn booking-btn--ghost"
                        style={{ padding: "0.4rem 0.75rem", fontSize: "0.85rem" }}
                      >
                        Hapus Foto
                      </button>
                    </div>
                  )}
                </>
              )}

              {step === 2 && (
                <>
                  <h2 className="booking-card__title">Apa masalahnya dan perkiraan biaya</h2>
                  <p className="booking-card__desc">
                    Pilih satu atau lebih keluhan pada {device} <strong>{model}</strong>.
                  </p>
                  <div className="booking-issue-grid">
                    {issueList.map((issue) => {
                      const active = selectedIssues.includes(issue.id);
                      return (
                        <button
                          key={issue.id}
                          type="button"
                          onClick={() => toggleIssue(issue.id)}
                          aria-pressed={active}
                          className={`booking-issue-btn ${active ? "booking-issue-btn--active" : ""}`}
                        >
                          <span className="booking-issue-btn__label">{issue.label}</span>
                          <span className="booking-issue-btn__price">
                            {issue.price > 0 ? `Mulai ${rupiah(issue.price)}` : "Cek Dulu"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <label className="booking-label">
                    Keluhan Lainnya (Opsional)
                    <textarea
                      rows={2}
                      value={otherIssue}
                      onChange={(e) => {
                        setOtherIssue(e.target.value);
                        setError("");
                      }}
                      placeholder="Ceritakan singkat kondisi perangkat..."
                      className="booking-input booking-textarea"
                    />
                  </label>
                  <div className="booking-estimate-box">
                    <span>Perkiraan Biaya Sementara</span>
                    <strong>{estimateLabel}</strong>
                  </div>
                </>
              )}

              {step === 3 && (
                <>
                  <h2 className="booking-card__title">Bagaimana unit sampai ke toko?</h2>
                  <div className="booking-delivery-list">
                    {DELIVERY_OPTIONS.map(({ id, title, desc, icon: Icon }) => {
                      const active = delivery === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            setDelivery(id);
                            setError("");
                          }}
                          className={`booking-delivery-btn ${active ? "booking-delivery-btn--active" : ""}`}
                        >
                          <span className="booking-delivery-btn__icon">
                            <Icon />
                          </span>
                          <span className="booking-delivery-btn__text">
                            <strong>{title}</strong>
                            <span>{desc}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {delivery === "Dijemput Kurir NexService" && (
                    <label className="booking-label">
                      Alamat Penjemputan
                      <textarea
                        rows={2}
                        value={address}
                        onChange={(e) => {
                          const next = e.target.value;
                          setAddress(next);
                          if (!returnAddrTouched) setReturnAddress(next);
                          setError("");
                        }}
                        placeholder="Jalan, nomor rumah, patokan..."
                        className="booking-input booking-textarea"
                      />
                    </label>
                  )}

                  <h2 className="booking-card__title" style={{ marginTop: "0.75rem" }}>
                    Bagaimana pengambilan unit setelah selesai?
                  </h2>
                  <div className="booking-delivery-list">
                    {RETURN_DELIVERY_OPTIONS.map(({ id, title, desc, icon: Icon }) => {
                      const active = returnDelivery === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            setReturnDelivery(id);
                            if (SHIPPING_RETURNS.has(id) && !returnAddress.trim() && address.trim()) {
                              setReturnAddress(address.trim());
                            }
                            setError("");
                          }}
                          className={`booking-delivery-btn ${active ? "booking-delivery-btn--active" : ""}`}
                        >
                          <span className="booking-delivery-btn__icon">
                            <Icon />
                          </span>
                          <span className="booking-delivery-btn__text">
                            <strong>{title}</strong>
                            <span>{desc}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {isReturnShipping && (
                    <label className="booking-label">
                      Alamat Pengiriman Unit Selesai ({returnDelivery})
                      <textarea
                        rows={2}
                        value={effectiveReturnAddress}
                        onChange={(e) => {
                          setReturnAddrTouched(true);
                          setReturnAddress(e.target.value);
                          setError("");
                        }}
                        placeholder="Jalan, nomor rumah, RT/RW, kecamatan, patokan..."
                        className="booking-input booking-textarea"
                      />
                      <span className="pdetail-order-total__note">
                        Biaya ongkos kirim akan diinformasikan melalui WhatsApp Customer Service saat persetujuan biaya servis.
                      </span>
                    </label>
                  )}
                  <label className="booking-label">
                    Jadwal / Perkiraan Waktu (Opsional)
                    <input
                      type="date"
                      value={schedule}
                      onChange={(e) => setSchedule(e.target.value)}
                      className="booking-input"
                    />
                  </label>
                </>
              )}

              {step === 4 && (
                <>
                  <h2 className="booking-card__title">Data Pelanggan</h2>
                  <p className="booking-card__desc">
                    Kami akan mengirim tanda terima dan kabar status servis lewat WhatsApp.
                  </p>
                  <label className="booking-label">
                    Nama Lengkap
                    <input
                      required
                      disabled={submitting}
                      value={customerName}
                      onChange={(e) => {
                        setCustomerName(e.target.value);
                        setError("");
                      }}
                      placeholder="Contoh: Dearly"
                      className="booking-input"
                    />
                  </label>
                  <label className="booking-label">
                    Nomor HP / WhatsApp
                    <input
                      required
                      type="tel"
                      disabled={submitting}
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        setError("");
                      }}
                      placeholder="0812xxxxxxxx"
                      className="booking-input"
                    />
                  </label>
                  <label className="booking-label">
                    Catatan Tambahan (Opsional)
                    <textarea
                      rows={2}
                      disabled={submitting}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Contoh: PIN layar, waktu hubungi terbaik..."
                      className="booking-input booking-textarea"
                    />
                  </label>
                  <dl className="booking-summary booking-summary--compact">
                    <div className="booking-summary__row">
                      <dt>Perangkat</dt>
                      <dd>{device} — {model}</dd>
                    </div>
                    <div className="booking-summary__row">
                      <dt>Perkiraan Biaya</dt>
                      <dd>{estimateLabel}</dd>
                    </div>
                    <div className="booking-summary__row">
                      <dt>Cara Unit Masuk</dt>
                      <dd>{delivery}</dd>
                    </div>
                    <div className="booking-summary__row">
                      <dt>Pengambilan Selesai</dt>
                      <dd>
                        {returnDelivery}
                        {isReturnShipping ? " (+ Ongkir via WA)" : ""}
                      </dd>
                    </div>
                  </dl>
                </>
              )}

              {error && (
                <p role="alert" className="booking-error">
                  {error}
                </p>
              )}

              <div className="booking-actions">
                {step > 1 ? (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setError("");
                      setStep((s) => s - 1);
                    }}
                    className="booking-btn booking-btn--ghost"
                  >
                    Kembali
                  </button>
                ) : (
                  <span />
                )}

                {step < 4 ? (
                  <button
                    key="next-step"
                    type="button"
                    onClick={nextStep}
                    className="booking-btn booking-btn--primary"
                  >
                    {step === 1
                      ? "Lanjut ke Keluhan"
                      : step === 2
                        ? "Lanjut ke Pengiriman"
                        : "Lanjut ke Data Diri"}
                  </button>
                ) : (
                  <button key="submit-booking" type="submit" disabled={submitting} className="booking-btn booking-btn--primary">
                    {submitting ? "Mengirim..." : "Konfirmasi Booking"}
                  </button>
                )}
              </div>
            </form>
          )}
        </section>

        <aside className="booking-aside">
          <div className="booking-info-card">
            <h2 className="booking-info-card__title">Kenapa Booking Di Sini?</h2>
            <ul className="booking-why-list">
              {WHY_ITEMS.map(([Icon, title, text]) => (
                <li key={title} className="booking-why-item">
                  <Icon className="booking-why-item__icon" />
                  <div>
                    <strong>{title}</strong>
                    <p>{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="booking-info-card">
            <p className="booking-location-label">LOKASI TOKO</p>
            <p className="booking-location-name">NexService, Jl. Braga No.50</p>
            <p className="booking-location-hours">Buka setiap Hari 09:00 sampai 21:00</p>
          </div>
        </aside>
      </div>
    </main>
  );
}
