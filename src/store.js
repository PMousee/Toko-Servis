// Satu sumber data dummy untuk semua halaman
import { useState } from "react";
import { products, serviceQueue, serviceDetails } from "./data.js";

const waiting = { "SRV-2035": "3 Jam", "SRV-2036": "1 Hari", "SRV-2037": "3 Hari" };
const services = [
  ...Object.entries(serviceDetails).map(([code, s]) => ({ ...s, code, waiting: waiting[code] })),
  ...serviceQueue,
];

// Samsung A55 yang tertulis 3x disatukan; IdeaPad Slim 3 hanya ada di desain Stock
const catalog = [
  ...products.filter((p, i) => products.findIndex((x) => x.name === p.name) === i),
  { id: 100, category: "Laptop", name: "Lenovo IdeaPad Slim 3", spec: "i3-12, 8/256 GB", price: 9750000, stock: 5 },
];

const DAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
export const today = () => DAYS[new Date().getDay()];
export const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
export const isToday = (x) => x.date.toDateString() === new Date().toDateString();
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
};
const record = (lines, method, date, trx) => lines.map((l) => ({ ...l, method, date, trx, day: DAYS[date.getDay()] }));

// Transaksi contoh 7 hari terakhir: [hariLalu, namaBarang, jumlah, metode]
const seed = [
  [0, "Lenovo IdeaPad Slim 3", 1, "Transfer"], [0, "Charger 20W", 2, "Tunai"],
  [1, "Asus VivoBook 14", 1, "Cicilan"], [2, "Iphone 13 128GB", 2, "QRIS"],
  [3, "Tempered Glass", 5, "Tunai"], [4, "Lenovo Legion 5", 1, "Transfer"],
  [5, "Samsung Galaxy A55", 1, "QRIS"], [6, "KingStone Fury Ram 16GB DDR5", 2, "Tunai"],
].flatMap(([ago, name, qty, method], i) =>
  record([{ ...catalog.find((p) => p.name === name), qty }], method, daysAgo(ago), `contoh-${i}`),
);

export default function useStore() {
  const [sales, setSales] = useState(seed);
  const addSale = (lines, method) => setSales((prev) => [...record(lines, method, new Date(), Date.now()), ...prev]);
  const [income, setIncome] = useState(() => [{ date: new Date(), amount: 2000000 }]); // pendapatan service
  const [productList, setProducts] = useState(catalog);
  const [serviceList, setServices] = useState(services);

  const setStep = (code, step, patch) =>
    setServices((prev) =>
      prev.map((s) => {
        if (s.code !== code) return s;
        const times = [...s.detail.times];
        times[step - 1] = `Hari ini ${new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}`;
        return { ...s, step, waiting: undefined, detail: { ...s.detail, ...patch, times } };
      }),
    );
  // Serah terima unit: biayanya masuk pendapatan service
  const removeService = (code) => {
    const service = serviceList.find((s) => s.code === code);
    if (!service) return;
    setIncome((prev) => [...prev, { date: new Date(), amount: Number(service.detail.cost.replace(/\D/g, "")) }]);
    setServices((prev) => prev.filter((s) => s.code !== code));
  };

  return { sales, addSale, income, products: productList, setProducts, services: serviceList, setServices, setStep, removeService };
}
