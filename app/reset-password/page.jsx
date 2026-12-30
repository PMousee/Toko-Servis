"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { Eye, EyeOff } from "lucide-react";
import Logo from "../../src/components/Logo.jsx";
import { apiRequest } from "../../src/lib/api/client.js";

export default function ResetPasswordPage() {
  const router = useRouter();
  const recoveryClientRef = useRef(null);
  const [checking, setChecking] = useState(true);
  const [sessionMode, setSessionMode] = useState(null); // "ssr" | "hash" | null
  const [userEmail, setUserEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    async function verifyRecoverySession() {
      // 1. Check implicit hash first (#access_token=...&refresh_token=...&type=recovery)
      try {
        const hash = typeof window !== "undefined" ? window.location.hash : "";
        if (hash) {
          const params = new URLSearchParams(hash.slice(1));
          const hashErr = params.get("error_code") || params.get("error");
          if (hashErr) {
            if (active) {
              setError(
                hashErr === "otp_expired"
                  ? "Tautan reset kata sandi sudah pernah digunakan atau kedaluwarsa. Silakan minta tautan baru."
                  : "Tautan reset kata sandi tidak valid. Silakan minta tautan baru.",
              );
              window.history.replaceState({}, "", "/reset-password");
              setSessionMode(null);
              setChecking(false);
            }
            return;
          }

          const accessToken = params.get("access_token");
          const refreshToken = params.get("refresh_token");
          if (accessToken && refreshToken) {
            const recoveryClient = createSupabaseClient(
              process.env.NEXT_PUBLIC_SUPABASE_URL,
              process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
              {
                auth: {
                  persistSession: false,
                  autoRefreshToken: false,
                  detectSessionInUrl: false,
                },
              },
            );
            const { data, error: setErr } = await recoveryClient.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (!active) return;
            if (!setErr && data?.user) {
              recoveryClientRef.current = recoveryClient;
              setSessionMode("hash");
              setUserEmail(data.user.email || "");
              window.history.replaceState({}, "", "/reset-password");
              setChecking(false);
              return;
            }
          }
        }
      } catch {
        // Fall through to SSR session check
      }

      // 2. Fallback: check SSR cookie session created by /auth/callback or /auth/confirm
      try {
        const res = await apiRequest("/api/auth/me");
        if (!active) return;
        if (res?.user?.id) {
          setSessionMode("ssr");
          setUserEmail(res.user.email || "");
          setChecking(false);
          return;
        }
      } catch {
        // No active session
      }

      if (active) {
        setSessionMode(null);
        setChecking(false);
      }
    }

    verifyRecoverySession();
    return () => {
      active = false;
    };
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setSuccess("");

    if (password.length < 6) {
      setError("Kata sandi baru minimal 6 karakter.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    setSubmitting(true);
    try {
      if (sessionMode === "hash" && recoveryClientRef.current) {
        const { error: updErr } = await recoveryClientRef.current.auth.updateUser({ password });
        if (updErr) {
          const msg = String(updErr.message || "");
          setError(
            msg.includes("different")
              ? "Kata sandi baru harus berbeda dari kata sandi sebelumnya."
              : msg || "Gagal memperbarui kata sandi.",
          );
          return;
        }
        await recoveryClientRef.current.auth.signOut();
        setSuccess("Kata sandi berhasil diperbarui! Silakan masuk menggunakan kata sandi baru Anda.");
        setTimeout(() => {
          router.replace("/");
        }, 1500);
      } else if (sessionMode === "ssr") {
        const res = await apiRequest("/api/auth/reset-password", {
          method: "POST",
          body: { password, confirmPassword },
        });
        setSuccess(res?.message || "Kata sandi berhasil diperbarui! Mengarahkan ke aplikasi...");
        setTimeout(() => {
          router.replace("/");
        }, 1200);
      }
    } catch (err) {
      setError(err.message || "Gagal memperbarui kata sandi.");
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) {
    return <main className="loading-screen">Memverifikasi tautan reset kata sandi...</main>;
  }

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
          <h1 className="login-hero__title">Atur ulang kata sandi akun Anda</h1>
          <p className="login-hero__desc">
            Buat kata sandi baru yang kuat dan mudah Anda ingat agar dapat kembali memantau servis dan transaksi NexService.
          </p>
        </section>

        <div className="login-form">
          <div>
            <div className="login-form__brand">
              <Logo className="login-form__logo" />
              <span>NexService</span>
            </div>
            <h2 className="login-form__title">Buat kata sandi baru</h2>
            <p className="login-form__subtitle">
              {userEmail
                ? `Masukkan kata sandi baru untuk akun ${userEmail}.`
                : "Masukkan kata sandi baru Anda di bawah ini."}
            </p>
          </div>

          {!sessionMode ? (
            <>
              <p role="alert" className="login-form__error">
                {error ||
                  "Tautan reset kata sandi tidak valid atau sudah kedaluwarsa. Silakan minta tautan reset baru dari halaman masuk."}
              </p>
              <Link href="/" className="login-form__submit login-form__link-btn">
                Kembali ke halaman masuk
              </Link>
            </>
          ) : (
            <form onSubmit={submit} className="login-form__fields">
              <label className="login-form__label">
                Kata sandi baru
                <div className="login-form__pw-wrap">
                  <input
                    type={showPw ? "text" : "password"}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="login-form__input login-form__input--pw"
                    disabled={submitting}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                    className="login-form__pw-toggle"
                    tabIndex={-1}
                  >
                    {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>

              <label className="login-form__label">
                Konfirmasi kata sandi baru
                <div className="login-form__pw-wrap">
                  <input
                    type={showConfirm ? "text" : "password"}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi baru"
                    className="login-form__input login-form__input--pw"
                    disabled={submitting}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={showConfirm ? "Sembunyikan konfirmasi" : "Lihat konfirmasi"}
                    className="login-form__pw-toggle"
                    tabIndex={-1}
                  >
                    {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>

              {error && <p role="alert" className="login-form__error">{error}</p>}
              {success && <p role="status" className="login-form__demo">{success}</p>}

              <button type="submit" className="login-form__submit" disabled={submitting}>
                {submitting ? "Menyimpan..." : "Simpan Kata Sandi Baru"}
              </button>
              <Link href="/" className="login-form__switch login-form__link-center">
                Kembali ke halaman masuk
              </Link>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
