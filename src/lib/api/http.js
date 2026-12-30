import { NextResponse } from "next/server";

export function ok(data, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export function fail(message, status = 400, details = undefined) {
  return NextResponse.json(
    {
      error: message,
      ...(details ? { details } : {}),
    },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

export function formatZodError(zodError) {
  const issues = zodError?.issues || [];
  if (issues.length === 0) return "Data masukan tidak valid.";
  return issues[0].message || "Data masukan tidak valid.";
}

export function translateDbError(error, fallback = "Terjadi kesalahan pada server.") {
  if (!error) return fallback;
  const msg = String(error.message || "");

  if (msg.includes("Invalid login credentials")) return "Email atau kata sandi salah.";
  if (msg.includes("Email not confirmed")) return "Email belum dikonfirmasi.";
  if (msg.includes("already registered") || msg.includes("Email sudah terdaftar")) return "Email sudah terdaftar.";
  if (msg.includes("rate limit") || msg.includes("only request this after")) {
    return "Terlalu banyak permintaan email. Mohon tunggu beberapa saat lalu coba lagi.";
  }
  if (msg.includes("New password should be different")) {
    return "Kata sandi baru harus berbeda dari kata sandi sebelumnya.";
  }
  if (msg.includes("Password should be at least")) return "Kata sandi minimal 6 karakter.";
  if (msg.includes("provider is not enabled")) {
    return "Login Google belum diaktifkan di pengaturan Supabase Dashboard.";
  }
  if (msg.includes("duplicate key")) return "Data yang sama sudah tercatat di database.";
  if (msg.includes("row-level security")) return "Anda tidak memiliki izin untuk aksi ini.";
  if (msg.includes("invalid input syntax")) return "Format parameter tidak valid.";

  // Preserve custom Indonesian exceptions raised by Postgres RPCs
  if (
    /^(Nama|Format|Kata sandi|Email|Silakan|Akses|Keranjang|Jumlah|Produk|Stok|Uang|Tiket|Unit|Keputusan|Anda|Tidak)/i.test(
      msg,
    )
  ) {
    return msg;
  }

  return fallback;
}

export async function parseJson(request) {
  try {
    return { data: await request.json(), error: null };
  } catch {
    return { data: null, error: "Format body JSON tidak valid." };
  }
}
