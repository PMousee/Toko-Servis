import Card from "./Card.jsx";
import { stats } from "../data.js";
import { isToday, sum } from "../store.js";

export default function StatsBar({ store }) {
  const { services, products, sales, income, returns = [] } = store;
  const sold = sales.filter(isToday);
  const grossToday = sum(sold, (s) => s.price * s.qty);
  const returnsToday = sum(
    returns.filter((r) => isToday({ date: r.created_at })),
    (r) => Number(r.refund_amount || 0),
  );
  const netToday = Math.max(0, grossToday - returnsToday);
  const rp = (n) => `RP ${n.toLocaleString("id-ID")}`;
  const live = {
    "Penjualan Hari Ini": [
      rp(netToday),
      `${new Set(sold.map((s) => s.trx)).size} Transaksi${returnsToday > 0 ? " (Net Retur)" : ""}`,
    ],
    "Pendapatan service": [rp(sum(income.filter(isToday), (i) => i.amount)), "Dari Unit Yang Di Selesaikan"],
    "Service Aktif": [services.length, `${services.filter((s) => s.step === 2).length} Menunggu Persetujuan`],
    "Stock Menipis": [products.filter((p) => p.stock > 0 && p.stock <= 5).length, `${products.filter((p) => p.stock === 0).length} Sudah Habis`],
  };
  const cards = stats.map((s) => (live[s.label] ? { ...s, value: live[s.label][0], note: live[s.label][1] } : s));
  return (
    <Card className="stats-bar">
      {cards.map((stat) => (
        <div key={stat.label} className="stats-bar__item">
          <p className="stats-bar__label">{stat.label}</p>
          <p className="stats-bar__value">{stat.value}</p>
          <p className="stats-bar__note">{stat.note}</p>
        </div>
      ))}
    </Card>
  );
}
