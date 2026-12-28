"use client";
import { useEffect, useState } from "react";
import App from "./App.jsx";
import Beranda from "./pelanggan/Beranda.jsx";
import Login from "./components/Login.jsx";
import useStore from "./store.js";

const ADMIN = { email: "admin@nexservice.id", password: "admin123", name: "Admin", role: "admin" };
const readStorage = (key, fallback) => {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) : fallback; }
  catch { return fallback; }
};

export default function Root() {
  const store = useStore();
  const [users, setUsers] = useState([]);
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const savedUsers = readStorage("nx:akun", []);
    const savedSession = readStorage("nx:session", null);
    setUsers(Array.isArray(savedUsers) ? savedUsers : []);
    if (savedSession?.role === "admin" || savedSession?.role === "pelanggan") setUser(savedSession);
    else localStorage.removeItem("nx:session");
    setReady(true);
  }, []);

  const signIn = (account) => {
    const session = { name: account.name, email: account.email, role: account.role };
    setUser(session);
    localStorage.setItem("nx:session", JSON.stringify(session));
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  const authenticate = ({ email, password }) => {
    const normalizedEmail = email.trim().toLowerCase();
    const account = normalizedEmail === ADMIN.email ? ADMIN : users.find((item) => item.email === normalizedEmail);
    if (!account || account.password !== password) return "Email atau kata sandi salah.";
    signIn(account);
    return "";
  };

  const register = ({ name, email, password }) => {
    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail === ADMIN.email || users.some((item) => item.email === normalizedEmail)) return "Email sudah terdaftar.";
    const account = { name: name.trim(), email: normalizedEmail, password, role: "pelanggan" };
    const nextUsers = [...users, account];
    setUsers(nextUsers);
    localStorage.setItem("nx:akun", JSON.stringify(nextUsers));
    signIn(account);
    return "";
  };

  const signOut = () => { localStorage.removeItem("nx:session"); setUser(null); };

  if (!ready) return <main className="loading-screen">Memuat akun...</main>;
  if (!user) return <Login onLogin={authenticate} onRegister={register} />;
  if (user.role === "admin") return <App store={store} onLogout={signOut} />;
  return <Beranda store={store} user={user} onLogout={signOut} />;
}
