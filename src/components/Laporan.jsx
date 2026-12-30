import { useEffect, useState } from "react";
import { Download, Menu, Save } from "lucide-react";
import Card from "./Card.jsx";
import { isToday, sum } from "../store.js";
import { apiRequest } from "../lib/api/client.js";
import { payMethods } from "../data.js";

const periods = ["Hari Ini", "7 Hari", "Bulan Ini"];
const reportTabs = ["Laba Rugi", "Arus Kas", "Neraca"];
const PERIOD_QUERY = { "Hari Ini": "today", "7 Hari": "7d", "Bulan Ini": "month" };
const DATE_FMT = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const rupiah = (n) => `${n < 0 ? "-" : ""}RP ${Math.abs(Number(n || 0)).toLocaleString("id-ID")}`;

function exportCsv(rows, filename) {
  const csv = ["Keterangan;Jumlah", ...rows.map((r) => r.join(";"))].join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export default function Laporan({ store, onMenuClick }) {
  const [period, setPeriod] = useState(periods[0]);
  const [tab, setTab] = useState(reportTabs[0]);
  const [report, setReport] = useState(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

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
  }, [period, store.sales.length, store.income.length, store.returns?.length, store.installments?.length, store.liveTick, reloadKey]);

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
  const returns = report?.summary?.returns ?? 0;
  const netGoods = report?.summary?.netGoods ?? Math.max(0, goods - returns);
  const service = report?.summary?.serviceRevenue ?? fallbackService;
  const interestRevenue = report?.summary?.interestRevenue ?? 0;
  const totalRevenue = report?.summary?.totalRevenue ?? netGoods + service + interestRevenue;
  const cost = report?.summary?.cogs ?? fallbackCost;
  const grossProfit = report?.summary?.grossProfit ?? totalRevenue - cost;
  const operational = report?.summary?.operational ?? fallbackOperational;
  const netProfit = report?.summary?.netProfit ?? grossProfit - operational;

  const cf = report?.cashFlow || {
    cashInTunai: 0,
    cashInDigital: 0,
    cashInInstallments: 0,
    creditPending: 0,
    totalCashIn: 0,
    cashOutReturns: returns,
    cashOutCogs: cost,
    cashOutOperational: operational,
    totalCashOut: returns + cost + operational,
    netCashFlow: -(returns + cost + operational),
  };

  const bs = report?.balanceSheet || {
    cashAndBank: 0,
    receivables: 0,
    inventoryValue: 0,
    totalAssets: 0,
    totalLiabilities: 0,
    totalEquity: 0,
  };

  const labaRugiRows = [
    ["Penjualan Produk (Bruto)", goods],
    ["Pengembalian Barang / Retur", -returns],
    ["Penjualan Produk (Neto)", netGoods],
    ["Pendapatan Service", service],
    ...(interestRevenue > 0 ? [["Pendapatan Bunga Cicilan (6% / 8% / 10%)", interestRevenue]] : []),
    ["Total Pendapatan", totalRevenue],
    ["Harga Pokok Dan SparePart", -cost],
    ["Laba Kotor", grossProfit],
    ["Biaya Operasional", -operational],
    ["Laba Bersih", netProfit],
  ];

  const arusKasRows = [
    ["Kas Masuk Tunai (Produk, Servis & Angsuran)", cf.cashInTunai],
    ["Kas Masuk Digital / Bank (QRIS, Transfer, E-Wallet, Kartu & Angsuran)", cf.cashInDigital],
    ...(cf.cashInInstallments > 0 ? [["↳ Termasuk Pelunasan Angsuran Cicilan", cf.cashInInstallments]] : []),
    ["Total Arus Kas Masuk", cf.totalCashIn],
    ...(cf.creditPending > 0 ? [["Piutang Penjualan Cicilan (Belum Jatuh Tempo)", cf.creditPending]] : []),
    ["Kas Keluar Retur / Refund", -cf.cashOutReturns],
    ["Kas Keluar Harga Pokok / Pembelian", -cf.cashOutCogs],
    ["Kas Keluar Biaya Operasional", -cf.cashOutOperational],
    ["Total Arus Kas Keluar", -cf.totalCashOut],
    ["Arus Kas Bersih", cf.netCashFlow],
  ];

  const neracaRows = [
    ["Aset — Kas & Bank (Tunai, Digital & Angsuran Lunas)", bs.cashAndBank],
    ["Aset — Piutang Usaha (Cicilan Belum Lunas)", bs.receivables],
    ["Aset — Persediaan Barang (Stok)", bs.inventoryValue],
    ["Total Aset", bs.totalAssets],
    ["Kewajiban / Utang Usaha", bs.totalLiabilities],
    ["Ekuitas / Modal & Laba Ditahan", bs.totalEquity],
    ["Total Kewajiban & Ekuitas", bs.totalLiabilities + bs.totalEquity],
  ];

  const activeRows = tab === "Laba Rugi" ? labaRugiRows : tab === "Arus Kas" ? arusKasRows : neracaRows;
  const csvFileName = tab === "Laba Rugi" ? "laba-rugi.csv" : tab === "Arus Kas" ? "arus-kas.csv" : "neraca.csv";

  const methods = report?.methods
    ? report.methods.map((m) => [m.name, m.millions])
    : payMethods.map((m) => [
        m,
        Math.round(sum(sold.filter((s) => s.method === m), (s) => s.price * s.qty) / 100000) / 10,
      ]);
  const max = Math.max(1, ...methods.map(([, v]) => v));
  const snapshots = report?.snapshots || [];

  const handleSaveSnapshot = async () => {
    if (saving) return;
    setSaving(true);
    setNotice("");
    try {
      const payload =
        tab === "Laba Rugi"
          ? {
              report_type: "Laba Rugi",
              period_label: period,
              total_income: totalRevenue,
              total_expense: cost + operational,
              net_amount: netProfit,
              payload: { summary: report?.summary || {} },
            }
          : tab === "Arus Kas"
            ? {
                report_type: "Arus Kas",
                period_label: period,
                total_income: cf.totalCashIn,
                total_expense: cf.totalCashOut,
                net_amount: cf.netCashFlow,
                payload: { cashFlow: cf },
              }
            : {
                report_type: "Neraca",
                period_label: `Posisi ${period}`,
                total_income: bs.totalAssets,
                total_expense: bs.totalLiabilities,
                net_amount: bs.totalEquity,
                payload: { balanceSheet: bs },
              };
      const res = await store.saveFinancialReport(payload);
      setNotice(res?.message || "Arsip laporan tersimpan.");
      setReloadKey((k) => k + 1);
    } catch (err) {
      setNotice(err.message || "Gagal menyimpan arsip laporan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-container">
      <header className="page-header">
        <button type="button" onClick={onMenuClick} aria-label="Buka menu" className="menu-btn"><Menu /></button>
        <div className="page-header__title-wrap">
          <h1 className="page-title">LAPORAN</h1>
          <p className="page-subtitle">Laba Rugi, Arus Kas &amp; Neraca Otomatis Dari Transaksi, Retur, Dan Service</p>
        </div>
        <div className="service-header-actions">
          <button type="button" onClick={handleSaveSnapshot} disabled={saving} className="page-action-btn">
            <Save /> {saving ? "Menyimpan..." : "Simpan Arsip"}
          </button>
          <button type="button" onClick={() => exportCsv(activeRows, csvFileName)} className="page-action-btn">
            <Download /> Eksport Excel
          </button>
        </div>
      </header>

      <div className="chip-row">
        {reportTabs.map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={`chip-btn ${tab === t ? "chip-btn--active" : ""}`}>
            {t}
          </button>
        ))}
        <span className="kasir-chip-divider" aria-hidden="true" />
        {periods.map((p) => (
          <button key={p} type="button" onClick={() => setPeriod(p)} className={`chip-btn ${period === p ? "chip-btn--active" : ""}`}>
            {p}
          </button>
        ))}
      </div>

      {notice && <p role="status" className="service-dialog__status">{notice}</p>}

      <div className="laporan-grid">
        <Card className="laporan-card">
          <h2 className="laporan-card__title">{tab} ({period})</h2>
          <dl>
            {activeRows.map(([label, value]) => (
              <div key={label} className={`laporan-row ${/^(Total|Laba|Arus Kas Bersih)/.test(label) ? "laporan-row--bold" : ""}`}>
                <dt>{label}</dt>
                <dd>{rupiah(value)}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <div className="laporan-side">
          <Card className="laporan-card">
            <h2 className="laporan-card__title--sm">Penjualan Produk per metode bayar (Juta Rp)</h2>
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

          <Card className="laporan-card">
            <h2 className="laporan-card__title--sm">Arsip Laporan Keuangan ({snapshots.length})</h2>
            {snapshots.length === 0 ? (
              <p className="modal-form__hint" style={{ marginTop: "0.5rem" }}>
                Klik Simpan Arsip untuk menyimpan snapshot laporan ke database.
              </p>
            ) : (
              <ul className="return-list" style={{ marginTop: "0.5rem" }}>
                {snapshots.slice(0, 6).map((snap) => (
                  <li key={snap.id} className="return-list__row">
                    <div>
                      <strong>{snap.report_type}</strong> · {snap.period_label}
                      <p className="modal-form__hint">{DATE_FMT.format(new Date(snap.created_at))}</p>
                    </div>
                    <strong>{rupiah(snap.net_amount)}</strong>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
