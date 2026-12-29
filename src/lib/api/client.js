"use client";

export async function apiRequest(path, options = {}) {
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(options.headers || {}),
  };

  const response = await fetch(path, {
    credentials: "include",
    ...options,
    headers,
    body: isFormData || options.body === undefined || typeof options.body === "string"
      ? options.body
      : JSON.stringify(options.body),
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const err = new Error(payload?.error || `Permintaan gagal (${response.status}).`);
    err.status = response.status;
    err.payload = payload;
    throw err;
  }

  return payload;
}
