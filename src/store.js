"use client";
import { useCallback, useEffect, useState } from "react";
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
  const [income, setIncome] = useState([]);
  const [products, setProducts] = useState([]);
  const [services, setServices] = useState([]);
  const [returns, setReturns] = useState([]);
  const [warrantyClaims, setWarrantyClaims] = useState([]);
  const [technicians, setTechnicians] = useState(defaultTechnicians);
  const [queueCount, setQueueCount] = useState(0);
  const [customerSummary, setCustomerSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadedUserId, setLoadedUserId] = useState(null);
  const [error, setError] = useState("");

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
    ];
    return Promise.all(requests);
  }, [isStaff, canFetchReturns, canFetchClaims]);

  const applyStoreData = useCallback(
    ([prodRes, srvRes, thirdRes, retRes, claimRes]) => {
      setProducts(prodRes.products || []);
      setServices(srvRes.services || []);
      setQueueCount(Number(srvRes.queueCount ?? 0));
      if (Array.isArray(srvRes.technicians) && srvRes.technicians.length > 0) {
        setTechnicians(srvRes.technicians);
      }

      if (isStaff) {
        setSales(normalizeSales(thirdRes.sales));
        setIncome(normalizeIncome(thirdRes.income));
        setReturns(retRes?.returns || []);
        setWarrantyClaims(claimRes?.claims || []);
        setCustomerSummary(null);
      } else {
        setCustomerSummary(thirdRes);
        setReturns([]);
        setWarrantyClaims(thirdRes?.claims || []);
        setQueueCount(Number(thirdRes.queueCount ?? srvRes.queueCount ?? 0));
      }
    },
    [isStaff],
  );

  const refresh = useCallback(async () => {
    if (!userId) {
      setSales([]);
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

  useEffect(() => {
    let active = true;

    if (!userId) {
      Promise.resolve().then(() => {
        if (!active) return;
        setSales([]);
        setIncome([]);
        setProducts([]);
        setServices([]);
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
    await refresh();
    return res;
  };

  // --- Customer Online Product Order ---
  const createOrder = async (payload) => {
    const res = await apiRequest("/api/orders", { method: "POST", body: payload });
    await refresh();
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
    await refresh();
    return res;
  };

  const setStep = async (code, step, patch = {}) => {
    const body = { step };
    if (patch.technician) body.technician_name = patch.technician;
    if (patch.work) body.diagnosis_work = patch.work;
    if (patch.cost !== undefined) {
      const numericCost = typeof patch.cost === "number" ? patch.cost : Number(String(patch.cost).replace(/\D/g, "")) || 0;
      body.final_cost = numericCost;
    }
    if (patch.partType) body.part_type = patch.partType;
    if (patch.note) body.note = patch.note;

    const res = await apiRequest(`/api/services/${encodeURIComponent(code)}`, {
      method: "PATCH",
      body,
    });
    setServices((prev) => prev.map((s) => (s.code === code ? res.ticket : s)));
    return res;
  };

  const rejectService = async (code) => {
    const res = await apiRequest(`/api/services/${encodeURIComponent(code)}`, {
      method: "PATCH",
      body: { status: "dibatalkan", note: "Pelanggan menolak biaya perbaikan" },
    });
    setServices((prev) => prev.filter((s) => s.code !== code));
    setQueueCount((c) => Math.max(0, c - 1));
    return res;
  };

  const deleteService = async (code) => {
    const res = await apiRequest(`/api/services/${encodeURIComponent(code)}`, {
      method: "DELETE",
    });
    setServices((prev) => prev.filter((s) => s.code !== code));
    setQueueCount((c) => Math.max(0, c - 1));
    return res;
  };

  const removeService = async (code, paymentMethod = "Tunai") => {
    const res = await apiRequest(`/api/services/${encodeURIComponent(code)}/handover`, {
      method: "POST",
      body: { payment_method: paymentMethod },
    });
    await refresh();
    return res;
  };

  const checkoutKasir = async ({ lines = [], serviceCodes = [], method = "Tunai", amountReceived = null }) => {
    let saleRes = null;
    const handoverResults = [];

    try {
      if (lines.length > 0) {
        const isProductOnly = serviceCodes.length === 0;
        const payload = {
          items: lines.map((l) => ({
            product_id: l.id,
            qty: l.qty,
            variant: l.variant || "Standar",
          })),
          payment_method: method,
          amount_received:
            isProductOnly && method === "Tunai" && amountReceived !== "" && amountReceived !== null
              ? Number(amountReceived)
              : null,
        };
        saleRes = await apiRequest("/api/sales", { method: "POST", body: payload });
      }

      for (const code of serviceCodes) {
        const hRes = await apiRequest(`/api/services/${encodeURIComponent(code)}/handover`, {
          method: "POST",
          body: { payment_method: method },
        });
        handoverResults.push(hRes);
      }
    } finally {
      await refresh();
    }

    return { sale: saleRes?.sale || null, handovers: handoverResults };
  };

  const createReturn = async (payload) => {
    const res = await apiRequest("/api/returns", { method: "POST", body: payload });
    await refresh();
    return res;
  };

  const createWarrantyClaim = async (payload) => {
    const res = await apiRequest("/api/warranty-claims", { method: "POST", body: payload });
    await refresh();
    return res;
  };

  const updateWarrantyClaim = async (id, payload) => {
    const res = await apiRequest(`/api/warranty-claims/${id}`, { method: "PATCH", body: payload });
    setWarrantyClaims((prev) => prev.map((c) => (c.id === id ? res.claim : c)));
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
    async (code, decision) => {
      const res = await apiRequest("/api/tracking/decision", {
        method: "POST",
        body: { code, decision },
      });
      await refresh();
      return res;
    },
    [refresh],
  );

  return {
    sales,
    income,
    products,
    services,
    returns,
    warrantyClaims,
    technicians,
    queueCount,
    customerSummary,
    loading: loading || (Boolean(userId) && loadedUserId !== userId),
    error,
    refresh,
    setProducts,
    setServices,
    uploadProductPhoto,
    createProduct,
    updateProduct,
    restockProduct,
    deleteProduct,
    addSale,
    checkoutKasir,
    createReturn,
    createWarrantyClaim,
    updateWarrantyClaim,
    saveFinancialReport,
    createOrder,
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
