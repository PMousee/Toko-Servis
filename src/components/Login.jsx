"use client";
import { useState } from "react";

export default function Login({ onLogin, onRegister }) {
  const [register, setRegister] = useState(false);
  const [error, setError] = useState("");
  const submit = (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const result = register
      ? onRegister({ name: data.name, email: data.email, password: data.password })
      : onLogin({ email: data.email, password: data.password });
    setError(result || "");
  };

  return (
    <main className="login-page">
      <div className="login-grid">
        <section className="login-hero">
          <div className="login-hero__brand">
            <span className="login-hero__logo">NX</span>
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

        <form key={String(register)} onSubmit={submit} className="login-form">
          <div>
            <div className="login-form__brand">NexService</div>
            <h2 className="login-form__title">{register ? "Buat akun pelanggan" : "Selamat datang kembali"}</h2>
            <p className="login-form__subtitle">{register ? "Daftar untuk mulai menggunakan layanan." : "Masuk untuk melanjutkan ke dashboard Anda."}</p>
          </div>
          {register && (
            <label className="login-form__label">
              Nama lengkap
              <input name="name" required autoComplete="name" className="login-form__input" placeholder="Nama Anda" />
            </label>
          )}
          <label className="login-form__label">
            Email
            <input name="email" type="email" required autoComplete="email" className="login-form__input" placeholder="nama@email.com" />
          </label>
          <label className="login-form__label">
            Kata sandi
            <input name="password" type="password" required minLength={6} autoComplete={register ? "new-password" : "current-password"} className="login-form__input" placeholder="Minimal 6 karakter" />
          </label>
          {error && <p role="alert" className="login-form__error">{error}</p>}
          <button className="login-form__submit">{register ? "Daftar sebagai pelanggan" : "Masuk"}</button>
          <button type="button" onClick={() => { setRegister(!register); setError(""); }} className="login-form__switch">
            {register ? "Sudah punya akun? Masuk" : "Belum punya akun? Daftar"}
          </button>
          {!register && (
            <div className="login-form__demo">
              <b>Akun admin demo</b><br />
              Email: admin@nexservice.id<br />
              Kata sandi: admin123
            </div>
          )}
        </form>
      </div>
    </main>
  );
}
