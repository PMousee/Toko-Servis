"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { apiRequest } from "./lib/api/client.js";
import { isStaffRole, KASIR_ROLES, SERVICE_ROLES } from "./lib/roles.js";
import { technicians as defaultTechnicians } from "./data.js";

const DAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export const today = () => DAYS[new Date().getDay()];
export const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
export const isToday = (x) => {
  const d = x?.date instanceof Date ? x.date : new Date(x?.date);
  return !Number.isNaN(d.getTime()) && d.toDateString() === new Date().toDateString();
};

function normalizeSales(rows) {
  return (rows || []).map((row) => ({
    ...row,
    date: row.date instanceof Date ? row.date : new Date(row.date),
  }));
}

function normalizeIncome(rows) {
  return (rows || []).map((row) => ({
    ...row,
    date: row.date instanceof Date ? row.date : new Date(row.date),
  }));
}

export default function useStore(user) {
  const [sales, setSales] = useState([]);
  const [pendingOrders, setPendingOrders] = useState([]);
  const [income, setIncome] = useState([]);
  const [products, setProducts] = useState([]);
  const [services, setServices] = useState([]);
  const [returns, setReturns] = useState([]);
  const [warrantyClaims, setWarrantyClaims] = useState([]);
  const [installments, setInstallments] = useState([]);
  const [technicians, setTechnicians] = useState(defaultTechnicians);
  const [queueCount, setQueueCount] = useState(0);
  const [customerSummary, setCustomerSummary] = useState(null);
  const [liveTick, setLiveTick] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadedUserId, setLoadedUserId] = useState(null);
  const [error, setError] = useState("");
  const syncingRef = useRef(false);

  const userId = user?.id || null;
  const userRole = user?.role || null;
  const isStaff = isStaffRole(userRole);
  const canFetchReturns = KASIR_ROLES.includes(userRole);
  const canFetchClaims = SERVICE_ROLES.includes(userRole);

  const fetchStoreData = useCallback(async () => {
    const requests = [
      apiRequest("/api/products"),
      apiRequest("/api/services"),
      isStaff ? apiRequest("/api/sales") : apiRequest("/api/customer/summary"),
      canFetchReturns ? apiRequest("/api/returns") : Promise.resolve({ returns: [] }),
      canFetchClaims ? apiRequest("/api/warranty-claims") : Promise.resolve({ claims: [] }),
      canFetchReturns ? apiRequest("/api/installments") : Promise.resolve({ installments: [] }),
    ];
    return Promise.all(requests);
  }, [isStaff, canFetchReturns, canFetchClaims]);

  const applyStoreData = useCallback(
    ([prodRes, srvRes, thirdRes, retRes, claimRes, instRes]) => {
      setProducts(prodRes.products || []);
      setServices(srvRes.services || []);
      setQueueCount(Number(srvRes.queueCount ?? 0));
      if (Array.isArray(srvRes.technicians) && srvRes.technicians.length > 0) {
        setTechnicians(srvRes.technicians);
      }

      if (isStaff) {
        setSales(normalizeSales(thirdRes.sales));
        setPendingOrders(thirdRes.pendingOrders || []);
        setIncome(normalizeIncome(thirdRes.income));
        setReturns(retRes?.returns || []);
        setWarrantyClaims(claimRes?.claims || []);
        setInstallments(instRes?.installments || []);
        setCustomerSummary(null);
      } else {
        setCustomerSummary(thirdRes);
        setPendingOrders([]);
        setReturns([]);
        setWarrantyClaims(thirdRes?.claims || []);
        setInstallments(thirdRes?.installments || []);
        setQueueCount(Number(thirdRes.queueCount ?? srvRes.queueCount ?? 0));
      }
      setLiveTick((n) => n + 1);
    },
    [isStaff],
  );

  // Silent background sync (never shows loading state or flickers UI)
  const silentRefresh = useCallback(async () => {
    if (!userId || syncingRef.current) return;
    syncingRef.current = true;
    try {
      const results = await fetchStoreData();
      applyStoreData(results);
    } catch {
      // Keep existing state intact if a background sync temporarily fails
    } finally {
      syncingRef.current = false;
    }
  }, [userId, fetchStoreData, applyStoreData]);

  const refresh = useCallback(async () => {
    if (!userId) {
      setSales([]);
      setPendingOrders([]);
      setIncome([]);
      setProducts([]);
      setServices([]);
      setReturns([]);
      setWarrantyClaims([]);
      setCustomerSummary(null);
      setQueueCount(0);
      setError("");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const results = await fetchStoreData();
      applyStoreData(results);
    } catch (err) {
      setError(err.message || "Gagal memuat data dari server.");
    } finally {
      setLoading(false);
    }
  }, [userId, fetchStoreData, applyStoreData]);

  // Initial load on user login/mount
  useEffect(() => {
    let active = true;

    if (!userId) {
      Promise.resolve().then(() => {
        if (!active) return;
        setSales([]);
        setPendingOrders([]);
        setIncome([]);
        setProducts([]);
        setServices([]);
        setReturns([]);
        setWarrantyClaims([]);
        setCustomerSummary(null);
        setQueueCount(0);
        setError("");
        setLoadedUserId(null);
        setLoading(false);
      });
      return () => {
        active = false;
      };
    }

    fetchStoreData()
      .then((results) => {
        if (!active) return;
        applyStoreData(results);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Gagal memuat data dari server.");
      })
      .finally(() => {
        if (active) {
          setLoadedUserId(userId);
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [userId, fetchStoreData, applyStoreData]);

  // Real-time live synchronization (Supabase Realtime postgres_changes + resilient focus/interval fallback)
  useEffect(() => {
    if (!userId || typeof window === "undefined") return;

    let disposed = false;
    let debounceTimer = null;
    let rtClient = null;
    let channel = null;

    const triggerSync = () => {
      if (disposed) return;
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        if (!disposed) silentRefresh();
      }, 250);
    };

    const syncAuthAndSubscribe = async () => {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      if (!url || !key) return;

      try {
        const tokenRes = await apiRequest("/api/auth/realtime-token");
        if (disposed || !tokenRes?.accessToken) return;

        rtClient = createSupabaseClient(url, key, {
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        });
        rtClient.realtime.setAuth(tokenRes.accessToken);

        const tables = isStaff
          ? [
              "products",
              "sales",
              "sale_items",
              "sales_returns",
              "service_tickets",
              "service_status_logs",
              "service_payments",
              "warranty_claims",
              "installment_plans",
              "installment_schedules",
            ]
          : [
              "products",
              "sales",
              "service_tickets",
              "service_status_logs",
              "warranty_claims",
              "installment_plans",
              "installment_schedules",
            ];

        channel = rtClient.channel(`nexservice-live-${userId}-${Date.now()}`);
        for (const table of tables) {
          channel = channel.on(
            "postgres_changes",
            { event: "*", schema: "public", table },
            triggerSync,
          );
        }
        channel.subscribe();
      } catch {
        // Fallback polling & visibility sync continue working seamlessly
      }
    };

    syncAuthAndSubscribe();

    // Refresh Realtime JWT every 40 minutes before 1h expiry
    const tokenRefreshInterval = setInterval(async () => {
      if (disposed || !rtClient) return;
      try {
        const tokenRes = await apiRequest("/api/auth/realtime-token");
        if (!disposed && tokenRes?.accessToken) {
          rtClient.realtime.setAuth(tokenRes.accessToken);
        }
      } catch {
        // Ignore transient token refresh failures
      }
    }, 40 * 60 * 1000);

    // Lightweight safety-net sync every 12s while tab is visible + immediate sync on tab focus
    const pollInterval = setInterval(() => {
      if (!disposed && document.visibilityState === "visible") {
        silentRefresh();
      }
    }, 12000);

    const onVisible = () => {
      if (document.visibilityState === "visible") triggerSync();
    };
    const onFocus = () => triggerSync();

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onFocus);

    return () => {
      disposed = true;
      if (debounceTimer) clearTimeout(debounceTimer);
      clearInterval(tokenRefreshInterval);
      clearInterval(pollInterval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onFocus);
      if (rtClient && channel) {
        rtClient.removeChannel(channel);
      }
    };
  }, [userId, isStaff, silentRefresh]);

  // --- Product CRUD (Admin/Staff) ---
  const uploadProductPhoto = async (file) => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await apiRequest("/api/products/upload", { method: "POST", body: fd });
    return res.url;
  };

  const createProduct = async (payload) => {
    const res = await apiRequest("/api/products", { method: "POST", body: payload });
    setProducts((prev) => [...prev, res.product]);
    return res;
  };

  const updateProduct = async (id, payload) => {
    const res = await apiRequest(`/api/products/${id}`, { method: "PATCH", body: payload });
    setProducts((prev) => prev.map((p) => (p.id === id ? res.product : p)));
    return res;
  };

  const restockProduct = async (id, amount, note = "Stok masuk") => {
    const res = await apiRequest(`/api/products/${id}/restock`, {
      method: "POST",
      body: { amount, note },
    });
    setProducts((prev) => prev.map((p) => (p.id === id ? res.product : p)));
    return res;
  };

  const deleteProduct = async (id) => {
    const res = await apiRequest(`/api/products/${id}`, { method: "DELETE" });
    setProducts((prev) => prev.filter((p) => p.id !== id));
    return res;
  };

  // --- POS Kasir Sale (Admin/Staff) ---
  const addSale = async (lines, method, amountReceived = null) => {
    const payload = {
      items: lines.map((l) => ({
        product_id: l.id,
        qty: l.qty,
        variant: l.variant || "Standar",
      })),
      payment_method: method,
      amount_received: method === "Tunai" && amountReceived !== "" && amountReceived !== null ? Number(amountReceived) : null,
    };
    const res = await apiRequest("/api/sales", { method: "POST", body: payload });
    await silentRefresh();
    return res;
  };

  // --- Customer Online Product Order + Kasir Confirmation ---
  const createOrder = async (payload) => {
    const res = await apiRequest("/api/orders", { method: "POST", body: payload });
    await silentRefresh();
    return res;
  };

  const resolveOrder = async (saleId, decision, paymentMethod = undefined, note = "", installmentTenor = null) => {
    const cleanNote = note?.trim();
    const res = await apiRequest(`/api/orders/${saleId}`, {
      method: "PATCH",
      body: {
        decision,
        ...(paymentMethod ? { payment_method: paymentMethod } : {}),
        ...(paymentMethod === "Cicilan" && installmentTenor ? { installment_tenor: installmentTenor } : {}),
        ...(cleanNote ? { note: cleanNote } : {}),
      },
    });
    await silentRefresh();
    return res;
  };

  // --- Service Tickets ---
  const uploadServicePhoto = async (file) => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await apiRequest("/api/services/upload", { method: "POST", body: fd });
    return res.url;
  };

  const createService = async (payload) => {
    const res = await apiRequest("/api/services", { method: "POST", body: payload });
    await silentRefresh();
    return res;
  };

  const setStep = async (code, step, patch = {}) => {
    const body = {};
    if (step !== undefined && step !== null) body.step = step;
    if (patch.technician) body.technician_name = patch.technician;
    if (patch.work) body.diagnosis_work = patch.work;
    if (patch.cost !== undefined) {
      const numericCost = typeof patch.cost === "number" ? patch.cost : Number(String(patch.cost).replace(/\D/g, "")) || 0;
      body.final_cost = numericCost;
    }
    if (patch.partType) body.part_type = patch.partType;
    if (patch.returnDeliveryMethod) body.return_delivery_method = patch.returnDeliveryMethod;
    if (patch.returnAddress !== undefined) body.return_address = patch.returnAddress;
    if (patch.paymentMethod) body.preferred_payment_method = patch.paymentMethod;
    if (patch.photoUrl !== undefined) body.photo_url = patch.photoUrl;
    if (patch.photoNote !== undefined) body.photo_note = patch.photoNote;
    if (patch.note) body.note = patch.note;

    const res = await apiRequest(`/api/services/${encodeURIComponent(code)}`, {
      method: "PATCH",
      body,
    });
    if (res?.ticket && Number(res.ticket.step ?? 0) >= 5) {
      setServices((prev) => prev.filter((s) => s.code !== code));
      setQueueCount((c) => Math.max(0, c - 1));
    } else if (res?.ticket) {
      setServices((prev) => prev.map((s) => (s.code === code ? res.ticket : s)));
    }
    setLiveTick((n) => n + 1);
    return res;
  };

  const rejectService = async (code) => {
    const res = await apiRequest(`/api/services/${encodeURIComponent(code)}`, {
      method: "PATCH",
      body: { status: "dibatalkan", note: "Pelanggan (datang ke toko) menolak biaya perbaikan" },
    });
    setServices((prev) => prev.filter((s) => s.code !== code));
    setQueueCount((c) => Math.max(0, c - 1));
    setLiveTick((n) => n + 1);
    return res;
  };

  const deleteService = async (code) => {
    const res = await apiRequest(`/api/services/${encodeURIComponent(code)}`, {
      method: "DELETE",
    });
    setServices((prev) => prev.filter((s) => s.code !== code));
    setQueueCount((c) => Math.max(0, c - 1));
    setLiveTick((n) => n + 1);
    return res;
  };

  const removeService = async (code, paymentMethod = "Tunai") => {
    const res = await apiRequest(`/api/services/${encodeURIComponent(code)}/handover`, {
      method: "POST",
      body: { payment_method: paymentMethod },
    });
    await silentRefresh();
    return res;
  };

  const checkoutKasir = async ({
    lines = [],
    serviceCodes = [],
    method = "Tunai",
    installmentTenor = null,
    amountReceived = null,
    customerName = "",
    customerPhone = "",
    paymentNote = "",
  }) => {
    let saleRes = null;
    const handoverResults = [];
    const cleanNote = paymentNote?.trim() || "";
    const tenorVal = method === "Cicilan" ? Number(installmentTenor || 3) : null;

    try {
      if (lines.length > 0) {
        const isProductOnly = serviceCodes.length === 0;
        const cleanName = customerName?.trim();
        const cleanPhone = customerPhone?.trim();
        const payload = {
          items: lines.map((l) => ({
            product_id: l.id,
            qty: l.qty,
            variant: l.variant || "Standar",
          })),
          payment_method: method,
          ...(tenorVal ? { installment_tenor: tenorVal } : {}),
          amount_received:
            isProductOnly && method === "Tunai" && amountReceived !== "" && amountReceived !== null
              ? Number(amountReceived)
              : null,
          ...(cleanName ? { customer_name: cleanName } : {}),
          ...(cleanPhone ? { customer_phone: cleanPhone } : {}),
          ...(cleanNote ? { note: cleanNote } : {}),
        };
        saleRes = await apiRequest("/api/sales", { method: "POST", body: payload });
      }

      for (const code of serviceCodes) {
        const hRes = await apiRequest(`/api/services/${encodeURIComponent(code)}/handover`, {
          method: "POST",
          body: {
            payment_method: method,
            ...(tenorVal ? { installment_tenor: tenorVal } : {}),
            ...(cleanNote ? { note: cleanNote } : {}),
          },
        });
        handoverResults.push(hRes);
      }
    } finally {
      await silentRefresh();
    }

    return { sale: saleRes?.sale || null, handovers: handoverResults };
  };

  const payInstallment = async (scheduleId, paymentMethod = "Tunai", note = "") => {
    const res = await apiRequest(`/api/installments/${scheduleId}/pay`, {
      method: "POST",
      body: { payment_method: paymentMethod, note: note?.trim() || "" },
    });
    await silentRefresh();
    return res;
  };

  const createReturn = async (payload) => {
    const res = await apiRequest("/api/returns", { method: "POST", body: payload });
    await silentRefresh();
    return res;
  };

  const createWarrantyClaim = async (payload) => {
    const res = await apiRequest("/api/warranty-claims", { method: "POST", body: payload });
    await silentRefresh();
    return res;
  };

  const updateWarrantyClaim = async (id, payload) => {
    const res = await apiRequest(`/api/warranty-claims/${id}`, { method: "PATCH", body: payload });
    setWarrantyClaims((prev) => prev.map((c) => (c.id === id ? res.claim : c)));
    setLiveTick((n) => n + 1);
    return res;
  };

  const saveFinancialReport = async (payload) => {
    return apiRequest("/api/reports", { method: "POST", body: payload });
  };

  // --- Tracking & Customer Approval ---
  const trackService = useCallback(async (query) => {
    const res = await apiRequest(`/api/tracking?q=${encodeURIComponent(query)}`);
    return res.ticket;
  }, []);

  const respondApproval = useCallback(
    async (code, decision, options = {}) => {
      const body = { code, decision };
      if (decision === "approve") {
        if (options.returnDeliveryMethod) body.return_delivery_method = options.returnDeliveryMethod;
        if (options.returnAddress !== undefined) body.return_address = options.returnAddress;
        if (options.paymentMethod) body.payment_method = options.paymentMethod;
        if (options.paymentMethod === "Cicilan" && options.installmentTenor) {
          body.installment_tenor = Number(options.installmentTenor);
        }
      }
      const res = await apiRequest("/api/tracking/decision", {
        method: "POST",
        body,
      });
      await silentRefresh();
      return res;
    },
    [silentRefresh],
  );

  return {
    sales,
    pendingOrders,
    income,
    products,
    services,
    returns,
    warrantyClaims,
    installments,
    technicians,
    queueCount,
    customerSummary,
    liveTick,
    loading: loading || (Boolean(userId) && loadedUserId !== userId),
    error,
    refresh,
    silentRefresh,
    setProducts,
    setServices,
    uploadProductPhoto,
    createProduct,
    updateProduct,
    restockProduct,
    deleteProduct,
    addSale,
    checkoutKasir,
    payInstallment,
    createReturn,
    createWarrantyClaim,
    updateWarrantyClaim,
    saveFinancialReport,
    createOrder,
    resolveOrder,
    uploadServicePhoto,
    createService,
    setStep,
    rejectService,
    deleteService,
    removeService,
    trackService,
    respondApproval,
  };
}
