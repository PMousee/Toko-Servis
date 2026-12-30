export const STATUS_TO_STEP = {
  diterima: 0,
  dicek_teknisi: 1,
  menunggu_persetujuan: 2,
  dikerjakan: 3,
  siap_diambil: 4,
  diambil: 5,
  dibatalkan: 6,
};

export const STEP_TO_STATUS = [
  "diterima",
  "dicek_teknisi",
  "menunggu_persetujuan",
  "dikerjakan",
  "siap_diambil",
  "diambil",
  "dibatalkan",
];

export const STATUS_LABELS = {
  diterima: "Diterima",
  dicek_teknisi: "Dicek Teknisi",
  menunggu_persetujuan: "Setujui Biaya",
  dikerjakan: "Dikerjakan",
  siap_diambil: "Siap Ambil",
  diambil: "Selesai",
  dibatalkan: "Ditolak",
};

const DAYS_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const WIB_TZ = "Asia/Jakarta";
const WIB_DATE_KEY_FMT = new Intl.DateTimeFormat("en-CA", {
  timeZone: WIB_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function getWibDayLabel(date) {
  const wib = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return DAYS_ID[wib.getUTCDay()];
}

export function formatTimeId(isoString) {
  if (!isoString) return "-";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "-";
  const now = new Date();
  const time = d.toLocaleTimeString("id-ID", { timeZone: WIB_TZ, hour: "2-digit", minute: "2-digit" });
  const targetDayKey = WIB_DATE_KEY_FMT.format(d);
  const todayKey = WIB_DATE_KEY_FMT.format(now);
  if (targetDayKey === todayKey) return `Hari ini ${time}`;
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  if (targetDayKey === WIB_DATE_KEY_FMT.format(yesterday)) return `Kemarin ${time}`;
  return `${d.toLocaleDateString("id-ID", { timeZone: WIB_TZ, day: "numeric", month: "short" })}, ${time}`;
}

export function formatWaitingLabel(isoString, status) {
  if (status !== "menunggu_persetujuan" || !isoString) return undefined;
  const diffMs = Date.now() - new Date(isoString).getTime();
  if (diffMs < 60 * 60 * 1000) return "Baru Saja";
  const hours = Math.floor(diffMs / (60 * 60 * 1000));
  if (hours < 24) return `${hours} Jam`;
  const days = Math.floor(hours / 24);
  return `${days} Hari`;
}

export function mapServiceTicketForAdmin(ticket) {
  const step = STATUS_TO_STEP[ticket.status] ?? 0;
  const logs = Array.isArray(ticket.service_status_logs)
    ? [...ticket.service_status_logs].sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    : [];
  const items = Array.isArray(ticket.service_ticket_items) ? ticket.service_ticket_items : [];

  const times = [];
  for (const log of logs) {
    const idx = STATUS_TO_STEP[log.status];
    if (idx !== undefined && idx <= 4) {
      times[idx] = formatTimeId(log.created_at);
    }
  }

  const activeCost = Number(ticket.final_cost || ticket.estimated_cost || 0);

  return {
    id: ticket.id,
    code: ticket.code,
    channel: ticket.channel || "walk_in",
    hasCustomerAccount: Boolean(ticket.customer_id),
    status: ticket.status,
    step,
    unit: ticket.unit_name,
    deviceType: ticket.device_type,
    customer: ticket.customer_name,
    waiting: formatWaitingLabel(ticket.updated_at || ticket.created_at, ticket.status),
    createdAt: ticket.created_at,
    updatedAt: ticket.updated_at,
    warrantyUntil: ticket.warranty_until,
    detail: {
      phone: ticket.customer_phone || "-",
      complaint: ticket.complaint || "-",
      technician: ticket.technician_name || "-",
      work: ticket.diagnosis_work || "-",
      partType: ticket.part_type || "Cek Diagnosa",
      cost: activeCost > 0 ? `RP ${activeCost.toLocaleString("id-ID")}` : "-",
      costNumber: activeCost,
      photo: ticket.photo_url || "",
      photoNote: ticket.photo_note || "",
      deliveryMethod: ticket.delivery_method || "Antar Sendiri ke Toko",
      pickupAddress: ticket.pickup_address || "",
      returnDeliveryMethod: ticket.return_delivery_method || "",
      returnAddress: ticket.return_address || "",
      preferredPaymentMethod: ticket.preferred_payment_method || "",
      installmentTenor: ticket.installment_tenor ? Number(ticket.installment_tenor) : null,
      customerNote: ticket.customer_note || "",
      times,
      items: items.map((i) => ({ id: i.id, label: i.label, amount: Number(i.amount || 0) })),
    },
  };
}

export function mapSaleRowsForAdmin(sales) {
  const rows = [];
  for (const sale of sales || []) {
    const date = new Date(sale.created_at);
    const day = getWibDayLabel(date);
    const items = Array.isArray(sale.sale_items) ? sale.sale_items : [];
    for (const item of items) {
      rows.push({
        id: item.product_id ?? item.id,
        saleItemId: item.id,
        saleId: sale.id,
        trx: sale.invoice_code,
        channel: sale.channel,
        paymentStatus: sale.payment_status,
        method: sale.payment_method,
        date: sale.created_at,
        day,
        name: item.product_name,
        category: item.product_category,
        spec: item.product_spec || "",
        variant: item.variant || "Standar",
        qty: Number(item.qty || 1),
        price: Number(item.unit_price || 0),
        cost: Number(item.unit_cost || 0),
        subtotal: Number(item.subtotal || 0),
      });
    }
  }
  return rows;
}

export function mapProductForFrontend(p, { includeCost = false } = {}) {
  const stock = Number(p.stock ?? 0);
  const threshold = Number(p.low_stock_threshold ?? 5);
  const rawImages = p.images && typeof p.images === "object" ? p.images : {};
  const hasStructuredImages = "front" in rawImages || "side" in rawImages || "back" in rawImages;
  const images = {
    front: hasStructuredImages ? (rawImages.front || "") : (p.image_url || ""),
    side: rawImages.side || "",
    back: rawImages.back || "",
  };
  const primaryImage = images.front || images.side || images.back || p.image_url || "";
  const mapped = {
    id: p.id,
    slug: p.slug,
    category: p.category,
    storefrontCategory: p.category === "HP" ? "Handphone" : p.category,
    name: p.name,
    spec: p.spec || "",
    description: p.description || p.spec || "",
    condition: p.condition || "Baru",
    price: Number(p.price || 0),
    stock,
    stockCount: stock,
    stockLabel: stock === 0 ? "Stok Habis" : stock <= threshold ? "Stok Terbatas" : "Tersedia",
    stockTone: stock === 0 ? "limited" : stock <= threshold ? "limited" : "available",
    warranty: p.warranty_label || "Garansi Toko",
    warranty_months: Number(p.warranty_months ?? 3),
    variants: Array.isArray(p.variants) && p.variants.length > 0 ? p.variants : ["Standar"],
    specs: Array.isArray(p.specs_detail) && p.specs_detail.length > 0
      ? p.specs_detail
      : [
          ["Kategori", p.category === "HP" ? "Handphone" : p.category],
          ["Kondisi", p.condition || "Baru"],
          ["Spesifikasi", p.spec || "-"],
        ],
    rating: String(p.rating ?? "4.8"),
    sold: Number(p.sold_count ?? 0),
    show_in_storefront: Boolean(p.show_in_storefront),
    image_url: primaryImage,
    images,
  };
  if (includeCost) {
    mapped.cost_price = Number(p.cost_price || 0);
  }
  return mapped;
}
