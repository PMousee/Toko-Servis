"use client";
import { useEffect, useState } from "react";
import App from "./App.jsx";
import Beranda from "./pelanggan/Beranda.jsx";
import Login from "./components/Login.jsx";
import useStore from "./store.js";
import { apiRequest } from "./lib/api/client.js";
import { ALL_ROLES, isStaffRole } from "./lib/roles.js";

const AUTH_ERROR_MESSAGES = {
  oauth_cancelled: "Login dengan Google dibatalkan.",
  auth_callback_failed: "Autentikasi Google gagal. Silakan coba lagi.",
  link_invalid: "Tautan verifikasi atau reset kata sandi tidak valid atau sudah kedaluwarsa.",
};

export default function Root() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [authError, setAuthError] = useState("");
  const store = useStore(user);

  // Handle implicit password recovery links redirected to root URL + persistent session check
  useEffect(() => {
    if (typeof window !== "undefined") {
      if (window.location.hash.includes("type=recovery") || window.location.hash.includes("error_code=otp_expired")) {
        window.location.replace(`/reset-password${window.location.hash}`);
        return;
      }
    }

    let active = true;
    let pendingAuthError = "";
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const errCode = params.get("auth_error");
      if (errCode) {
        pendingAuthError = AUTH_ERROR_MESSAGES[errCode] || "Autentikasi gagal. Silakan coba lagi.";
        params.delete("auth_error");
        const nextSearch = params.toString();
        window.history.replaceState({}, "", `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}`);
      }
    }

    apiRequest("/api/auth/me")
      .then((res) => {
        if (!active) return;
        const current = res?.user;
        if (current && ALL_ROLES.includes(current.role)) {
          setUser(current);
        } else {
          setUser(null);
          if (pendingAuthError) setAuthError(pendingAuthError);
        }
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
        if (pendingAuthError) setAuthError(pendingAuthError);
      })
      .finally(() => {
        if (active) setReady(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const authenticate = async ({ email, password }) => {
    try {
      const res = await apiRequest("/api/auth/login", {
        method: "POST",
        body: { email, password },
      });
      setAuthError("");
      setUser(res.user);
      window.scrollTo({ top: 0, behavior: "instant" });
      return { ok: true, message: "" };
    } catch (err) {
      return { ok: false, message: err.message || "Email atau kata sandi salah." };
    }
  };

  const register = async ({ name, email, password, phone }) => {
    try {
      const res = await apiRequest("/api/auth/register", {
        method: "POST",
        body: { name, email, password, phone: phone || "" },
      });
      return {
        ok: true,
        message: res.message || "Pendaftaran berhasil! Silakan masuk dengan akun Anda.",
        email: res.user?.email || email,
      };
    } catch (err) {
      return { ok: false, message: err.message || "Gagal mendaftarkan akun." };
    }
  };

  const signInWithGoogle = async () => {
    try {
      const res = await apiRequest("/api/auth/oauth/google", { method: "POST" });
      if (res?.url) {
        window.location.assign(res.url);
        return { ok: true };
      }
      return { ok: false, message: "Gagal memulai login dengan Google." };
    } catch (err) {
      return { ok: false, message: err.message || "Gagal memulai login dengan Google." };
    }
  };

  const requestPasswordReset = async ({ email }) => {
    try {
      const res = await apiRequest("/api/auth/forgot-password", {
        method: "POST",
        body: { email },
      });
      return {
        ok: true,
        message:
          res.message ||
          "Jika email terdaftar, tautan reset kata sandi sudah dikirim ke email Anda.",
      };
    } catch (err) {
      return { ok: false, message: err.message || "Gagal mengirim tautan reset kata sandi." };
    }
  };

  const signOut = async () => {
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
    } catch {
      // Clear local session state even if network fails
    } finally {
      setUser(null);
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  };

  if (!ready) return <main className="loading-screen">Memuat akun...</main>;
  if (!user) {
    return (
      <Login
        key={authError || "default"}
        initialError={authError}
        onLogin={authenticate}
        onRegister={register}
        onGoogleLogin={signInWithGoogle}
        onForgotPassword={requestPasswordReset}
      />
    );
  }
  if (isStaffRole(user.role)) {
    return <App store={store} user={user} onLogout={signOut} />;
  }
  return <Beranda store={store} user={user} onLogout={signOut} />;
}
