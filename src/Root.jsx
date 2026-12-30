"use client";
import { useEffect, useState } from "react";
import App from "./App.jsx";
import Beranda from "./pelanggan/Beranda.jsx";
import Login from "./components/Login.jsx";
import useStore from "./store.js";
import { apiRequest } from "./lib/api/client.js";
import { ALL_ROLES, isStaffRole } from "./lib/roles.js";

export default function Root() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const store = useStore(user);

  // Persistent session check on app mount (auto-login like Shopee if session cookie is valid)
  useEffect(() => {
    let active = true;
    apiRequest("/api/auth/me")
      .then((res) => {
        if (!active) return;
        const current = res?.user;
        if (current && ALL_ROLES.includes(current.role)) {
          setUser(current);
        } else {
          setUser(null);
        }
      })
      .catch(() => {
        if (active) setUser(null);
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
  if (!user) return <Login onLogin={authenticate} onRegister={register} />;
  if (isStaffRole(user.role)) {
    return <App store={store} user={user} onLogout={signOut} />;
  }
  return <Beranda store={store} user={user} onLogout={signOut} />;
}
