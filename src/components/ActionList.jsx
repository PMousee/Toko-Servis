import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Card from "./Card.jsx";
import ServiceDetail from "./ServiceDetail.jsx";
import { actionTabs } from "../data.js";

const toneClass = {
  warning: "action-list__dot--warning",
  success: "action-list__dot--success",
  danger: "action-list__dot--danger",
};

function FilterChip({ label, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`action-chip ${active ? "action-chip--active" : ""}`}
    >
      {label}
    </button>
  );
}

export default function ActionList({
  store,
  canKasir = true,
  canService = true,
  canStock = true,
  onSendToKasir,
  onOpenPendingOrders,
  onCreateAccount,
}) {
  const [activeTab, setActiveTab] = useState("all");

  const [openCode, setOpenCode] = useState(null);
  const [page, setPage] = useState(1);
  const { services, products, pendingOrders = [], technicians, setStep, rejectService } = store;

  const visibleTabs = actionTabs.filter((tab) => {
    if (tab.id === "service") return canService;
    if (tab.id === "stock") return canStock;
    return true;
  });

  const labels = { 2: "Menunggu Persetujuan Biaya", 3: "Sedang Dikerjakan", 4: "Siap Diambil" };
  const list = [
    ...(canKasir && pendingOrders.length > 0
      ? [
          {
            id: "pending-orders",
            type: "orders",
            tone: "warning",
            title: `${pendingOrders.length} Pesanan Produk Menunggu Konfirmasi Kasir`,
            note: pendingOrders
              .slice(0, 2)
              .map((o) => `#${o.invoice_code} (${o.customer_name})`)
              .join(", "),
          },
        ]
      : []),
    ...services
      .filter((s) => (canService ? s.step >= 2 && s.step <= 4 : s.step === 4))
      .sort((a, b) => a.step - b.step)
      .map((s) => ({
        id: s.code,
        type: s.step === 4 ? "ready" : "service",
        tone: s.step === 4 ? "success" : "warning",
        title: `${s.code} | ${s.unit} ${labels[s.step]}`,
        note: `${s.detail.cost}, Pelanggan ${s.customer}${s.waiting ? `, Sudah ${s.waiting}` : ""}`,
      })),
  ];
  const low = canStock ? products.filter((p) => p.stock <= 5) : [];
  if (low.length) {
    const empty = low.filter((p) => p.stock === 0).length;
    list.splice(5, 0, {
      id: "stock", type: "stock", tone: "danger",
      title: `${low.length - empty} Stock Menipis, ${empty} Habis`,
      note: `${low.slice(0, 2).map((p) => p.name).join(", ")}${low.length > 2 ? " Dan Lainnya" : ""}`,
    });
  }

  const effectiveTab = visibleTabs.some((t) => t.id === activeTab) ? activeTab : "all";
  const filtered = effectiveTab === "all" ? list : list.filter((item) => item.type === effectiveTab);
  const pages = Math.max(1, Math.ceil(filtered.length / 6));
  const current = Math.min(page, pages);
  const items = filtered.slice((current - 1) * 6, current * 6);
  const opened = canService ? services.find((s) => s.code === openCode) : null;

  const handleItemClick = (item) => {
    if (item.type === "orders") {
      if (onOpenPendingOrders) onOpenPendingOrders();
      return;
    }
    if (item.type === "stock") return;
    if (!canService && item.type === "ready" && canKasir && onSendToKasir) {
      onSendToKasir(item.id);
      return;
    }
    if (canService) setOpenCode(item.id);
  };

  return (
    <Card className="action-list">
      <h2 className="action-list__title">Perlu Tindakan</h2>

      <div className="action-list__tabs">
        {visibleTabs.map((tab) => (
          <FilterChip
            key={tab.id}
            label={tab.label}
            active={effectiveTab === tab.id}
            onClick={() => { setActiveTab(tab.id); setPage(1); }}
          />
        ))}
      </div>

      <ul className="action-list__items">
        {items.map((item) => (
          <li key={item.id} className="action-list__row">
            <button
              type="button"
              onClick={() => handleItemClick(item)}
              className="action-list__btn"
            >
              <span className={`action-list__dot ${toneClass[item.tone]}`} />
              <span className="action-list__text">
                <span className="action-list__item-title">{item.title}</span>
                <span className="action-list__item-note">{item.note}</span>
              </span>
              <ChevronRight className="action-list__chevron" />
            </button>
          </li>
        ))}

        {items.length === 0 && (
          <li className="action-list__empty">
            {store.loading ? "Memuat data..." : "Tidak ada tindakan."}
          </li>
        )}
      </ul>

      {opened && (
        <ServiceDetail
          key={opened.code}
          item={opened}
          technicians={technicians}
          onClose={() => setOpenCode(null)}
          onStep={(step, patch) => setStep(openCode, step, patch)}
          onUploadPhoto={store.uploadServicePhoto}
          onReject={() => rejectService(openCode)}
          onCreateAccount={
            onCreateAccount
              ? (ticket) => {
                  setOpenCode(null);
                  onCreateAccount(ticket);
                }
              : undefined
          }
          onSendToKasir={
            onSendToKasir
              ? (code) => {
                  setOpenCode(null);
                  onSendToKasir(code);
                }
              : undefined
          }
        />
      )}

      {/* Pagination */}
      <div className="action-list__pagination">
        <button type="button" aria-label="Halaman sebelumnya" onClick={() => setPage(Math.max(1, current - 1))}>
          <ChevronLeft className="action-list__page-icon" />
        </button>
        <span className="action-list__page-num">{current}</span>
        <button type="button" aria-label="Halaman berikutnya" onClick={() => setPage(Math.min(pages, current + 1))}>
          <ChevronRight className="action-list__page-icon" />
        </button>
      </div>
    </Card>
  );
}
