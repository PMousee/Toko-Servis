import { useEffect, useState } from "react";
import { Download, Menu } from "lucide-react";
import Card from "./Card.jsx";
import { isToday, sum } from "../store.js";
import { apiRequest } from "../lib/api/client.js";

const periods = ["Hari Ini", "7 Hari", "Bulan Ini"];
const PERIOD_QUERY = { "Hari Ini": "today", "7 Hari": "7d", "Bulan Ini": "month" };
const rupiah = (n) => `${n < 0 ? "-" : ""}RP ${Math.abs(n).toLocaleString("id-ID")}`;

function exportCsv(rows) {
  const csv = ["Keterangan;Jumlah", ...rows.map((r) => r.join(";"))].join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  link.download = "laba-rugi.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export default function Laporan({ store, onMenuClick }) {
  const [period, setPeriod] = useState(periods[0]);
  const [report, setReport] = useState(null);

  useEffect(() => {
    let active = true;
    apiRequest(`/api/reports?period=${PERIOD_QUERY[period]}`)
      .then((res) => {
        if (active) setReport(res);
      })
      .catch(() => {
        if (active) setReport(null);
      });
    return () => {
      active = false;
    };
  }, [period, store.sales.length, store.income.length]);

  const now = new Date();
  const since = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  const inPeriod = {
    "Hari Ini": isToday,
    "7 Hari": (x) => new Date(x.date) >= since,
    "Bulan Ini": (x) => {
      const d = new Date(x.date);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    },
  }[period];

  const sold = store.sales.filter(inPeriod);
  const fallbackGoods = sum(sold, (s) => s.price * s.qty);
  const fallbackService = sum(store.income.filter(inPeriod), (i) => i.amount);
  const fallbackCost = Math.round(fallbackGoods * 0.75);
  const fallbackTotalRev = fallbackGoods + fallbackService;
  const fallbackOperational =
    fallbackTotalRev > 0 ? 50000 * { "Hari Ini": 1, "7 Hari": 7, "Bulan Ini": now.getDate() }[period] : 0;

  const goods = report?.summary?.goods ?? fallbackGoods;
  const service = report?.summary?.serviceRevenue ?? fallbackService;
  const totalRevenue = report?.summary?.totalRevenue ?? goods + service;
  const cost = report?.summary?.cogs ?? fallbackCost;
  const grossProfit = report?.summary?.grossProfit ?? totalRevenue - cost;
  const operational = report?.summary?.operational ?? fallbackOperational;
  const netProfit = report?.summary?.netProfit ?? grossProfit - operational;

  const rows = [
    ["Penjualan Produk", goods],
    ["Pendapatan Service", service],
    ["Total Pendapatan", totalRevenue],
    ["Harga Pokok Dan SparePart", -cost],
    ["Laba Kotor", grossProfit],
    ["Biaya Operasional", -operational],
    ["Laba Bersih", netProfit],
  ];

  const methods = report?.methods
    ? report.methods.map((m) => [m.name, m.millions])
    : ["Tunai", "QRIS", "Transfer", "Cicilan"].map((m) => [
        m,
        Math.round(sum(sold.filter((s) => s.method === m), (s) => s.price * s.qty) / 100000) / 10,
      ]);
  const max = Math.max(1, ...methods.map(([, v]) => v));

  return (
    <div className="page-container">
      <header className="page-header">
        <button type="button" onClick={onMenuClick} aria-label="Buka menu" className="menu-btn"><Menu /></button>
        <div className="page-header__title-wrap">
          <h1 className="page-title">LAPORAN</h1>
          <p className="page-subtitle">Laba Rugi Dihitung Otomatis Dari Transaksi Dan Service</p>
        </div>
        <button type="button" onClick={() => exportCsv(rows)} className="page-action-btn">
          <Download /> Eksport Excel
        </button>
      </header>
      <div className="chip-row">
        {periods.map((p) => (
          <button key={p} type="button" onClick={() => setPeriod(p)} className={`chip-btn ${period === p ? "chip-btn--active" : ""}`}>{p}</button>
        ))}
      </div>

      <div className="laporan-grid">
        <Card className="laporan-card">
          <h2 className="laporan-card__title">Laba Rugi</h2>
          <dl>
            {rows.map(([label, value]) => (
              <div key={label} className={`laporan-row ${/^(Total|Laba)/.test(label) ? "laporan-row--bold" : ""}`}>
                <dt>{label}</dt>
                <dd>{rupiah(value)}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card className="laporan-card">
          <h2 className="laporan-card__title--sm">Penjualan Produk per metode bayar</h2>
          <div className="laporan-bars">
            {methods.map(([name, value]) => (
              <div key={name} className="laporan-bar-item">
                <span>{value.toLocaleString("id-ID")}</span>
                <span className="laporan-bar" style={{ height: (value / max) * 135 }} />
                <span>{name}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
