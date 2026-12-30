"use client";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import Logo from "./Logo.jsx";

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.28a12 12 0 0 0 0 10.78l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.94 1.19 15.23 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1C6.23 6.87 8.88 4.76 12 4.76Z"
      />
    </svg>
  );
}

export default function Login({ onLogin, onRegister, onGoogleLogin, onForgotPassword, initialError = "" }) {
  const [mode, setMode] = useState("login"); // "login" | "register" | "forgot"
  const [error, setError] = useState(initialError);
  const [success, setSuccess] = useState("");
  const [prefillEmail, setPrefillEmail] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const isRegister = mode === "register";
  const isForgot = mode === "forgot";
  const busy = submitting || googleLoading;

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
    setSuccess("");
    setShowPassword(false);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    setSuccess("");
    setSubmitting(true);

    try {
      const data = Object.fromEntries(new FormData(e.currentTarget));

      if (isForgot) {
        const result = await onForgotPassword({ email: data.email });
        if (result?.ok) {
          setPrefillEmail(data.email || "");
          setSuccess(
            result.message ||
              "Tautan reset kata sandi telah dikirim ke email Anda. Periksa kotak masuk atau folder Spam.",
          );
        } else {
          setError(typeof result === "string" ? result : result?.message || "Gagal mengirim email reset kata sandi.");
        }
      } else if (isRegister) {
        const result = await onRegister({
          name: data.name,
          email: data.email,
          phone: data.phone || "",
          password: data.password,
        });
        if (result?.ok) {
          setPrefillEmail(result.email || data.email || "");
          setMode("login");
          setSuccess(result.message || "Pendaftaran berhasil! Silakan masuk dengan akun Anda.");
        } else {
          setError(typeof result === "string" ? result : result?.message || "Gagal mendaftar.");
        }
      } else {
        const result = await onLogin({ email: data.email, password: data.password });
        if (result && !result.ok) {
          setError(typeof result === "string" ? result : result?.message || "Email atau kata sandi salah.");
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    if (busy || !onGoogleLogin) return;
    setError("");
    setSuccess("");
    setGoogleLoading(true);
    try {
      const result = await onGoogleLogin();
      if (result && !result.ok) {
        setError(result.message || "Gagal masuk dengan Google.");
        setGoogleLoading(false);
      }
    } catch {
      setError("Gagal masuk dengan Google.");
      setGoogleLoading(false);
    }
  };

  return (
    <main className="login-page">
      <div className="login-grid">
        <section className="login-hero">
          <div className="login-hero__brand">
            <Logo className="login-hero__logo" />
            <div>
              <b className="login-hero__brand-name">NexService</b>
              <span className="login-hero__brand-sub">Toko dan Service HP/Laptop</span>
            </div>
          </div>
          <h1 className="login-hero__title">Satu akun untuk semua gadget Anda</h1>
          <p className="login-hero__desc">Masuk atau daftar untuk memantau servis, melihat riwayat, dan mengakses layanan NexService.</p>
          <div className="login-hero__cards">
            {[
              ["Kartu Garansi Tersimpan", "Riwayat dan informasi garansi tersimpan di akun Anda."],
              ["Setujui Biaya dari Mana Saja", "Lihat informasi layanan dan pantau proses servis."],
              ["Akses Sesuai Peran", "Pelanggan dan admin mendapatkan dashboard masing-masing."],
            ].map(([title, description]) => (
              <div key={title} className="login-hero__card">
                <b>{title}</b>
                <span>{description}</span>
              </div>
            ))}
          </div>
        </section>

        <form key={mode} onSubmit={submit} className="login-form">
          <div>
            <div className="login-form__brand">
              <Logo className="login-form__logo" />
              <span>NexService</span>
            </div>
            <h2 className="login-form__title">
              {isForgot ? "Lupa kata sandi?" : isRegister ? "Buat akun pelanggan" : "Selamat datang kembali"}
            </h2>
            <p className="login-form__subtitle">
              {isForgot
                ? "Masukkan email akun Anda untuk menerima tautan pengaturan ulang kata sandi."
                : isRegister
                  ? "Daftar untuk mulai menggunakan layanan."
                  : "Masuk untuk melanjutkan ke dashboard Anda."}
            </p>
          </div>

          {isRegister && (
            <>
              <label className="login-form__label">
                Nama lengkap
                <input name="name" required autoComplete="name" className="login-form__input" placeholder="Nama Anda" disabled={busy} />
              </label>
              <label className="login-form__label">
                Nomor WhatsApp
                <input name="phone" type="tel" required autoComplete="tel" className="login-form__input" placeholder="0812xxxxxxxx" disabled={busy} />
              </label>
            </>
          )}

          <label className="login-form__label">
            Email
            <input
              name="email"
              type="email"
              required
              defaultValue={!isRegister ? prefillEmail : ""}
              autoComplete="email"
              className="login-form__input"
              placeholder="nama@email.com"
              disabled={busy}
            />
          </label>

          {!isForgot && (
            <div>
              <label className="login-form__label">
                Kata sandi
                <div className="login-form__pw-wrap">
                  <input
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    autoComplete={isRegister ? "new-password" : "current-password"}
                    className="login-form__input login-form__input--pw"
                    placeholder="Minimal 6 karakter"
                    disabled={busy}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                    className="login-form__pw-toggle"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>
              {!isRegister && (
                <div className="login-form__row-right">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => switchMode("forgot")}
                    className="login-form__forgot"
                  >
                    Lupa kata sandi?
                  </button>
                </div>
              )}
            </div>
          )}

          {error && <p role="alert" className="login-form__error">{error}</p>}
          {success && <p role="status" className="login-form__demo">{success}</p>}

          <button type="submit" className="login-form__submit" disabled={busy}>
            {submitting
              ? "Memproses..."
              : isForgot
                ? "Kirim Tautan Reset Kata Sandi"
                : isRegister
                  ? "Daftar sebagai pelanggan"
                  : "Masuk"}
          </button>

          {!isForgot && (
            <>
              <div className="login-form__divider" aria-hidden="true">
                <span>atau</span>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogle}
                className="login-form__google"
              >
                <GoogleIcon />
                <span>{googleLoading ? "Menghubungkan ke Google..." : "Lanjutkan dengan Google"}</span>
              </button>
            </>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => switchMode(isForgot || isRegister ? "login" : "register")}
            className="login-form__switch"
          >
            {isForgot
              ? "Kembali ke halaman masuk"
              : isRegister
                ? "Sudah punya akun? Masuk"
                : "Belum punya akun? Daftar"}
          </button>
        </form>
      </div>
    </main>
  );
}
