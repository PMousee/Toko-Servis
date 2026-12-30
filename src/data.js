export const stats = [
  { label: "Penjualan Hari Ini", value: "RP 20.000.000", note: "23 Transaksi" },
  { label: "Pendapatan service", value: "RP 2.000.000", note: "Dari Unit Yang Di Selesaikan" },
  { label: "Service Aktif", value: "13", note: "4 Menunggu Persetujuan" },
  { label: "Stock Menipis", value: "7", note: "3 Sudah Habis" },
];

export const actionTabs = [
  { id: "all", label: "Semua" },
  { id: "service", label: "Service" },
  { id: "ready", label: "Siap Diambil" },
  { id: "stock", label: "Stock" },
];

// tone: warna indikator titik (warning = oranye, success = hijau, danger = merah)
export const actionItems = [
  { id: 1, type: "service", tone: "warning", title: "SRV - 2034 | Iphone 18 Menunggu Persetujuan Biaya", note: "RP 500.000, Pelanggan Ferdi, Baru Saja" },
  { id: 2, type: "service", tone: "warning", title: "SRV - 2035 | Lenovo Legion Menunggu Persetujuan Biaya", note: "RP 800.000, Pelanggan Dearly, Sudah 3 Jam" },
  { id: 3, type: "service", tone: "warning", title: "SRV - 2036 | Iphone 15 Menunggu Persetujuan Biaya", note: "RP 600.000, Pelanggan Gani, Sudah 1 Hari" },
  { id: 4, type: "service", tone: "warning", title: "SRV - 2037 | Asus Rog Menunggu Persetujuan Biaya", note: "RP 900.000, Pelanggan Lendra, Sudah 3 Hari" },
  { id: 5, type: "ready", tone: "success", title: "SRV - 2038 | Mac Book Air M5 Menunggu Siap Di Ambil", note: "Hubungi Agus, Tagihan RP 700.000" },
  { id: 6, type: "stock", tone: "danger", title: "6 Stock Menipis, 4 Habis", note: "Iphone 13, Lcd Iphone 15 Dan Lainnya" },
];

// Penjualan 7 hari terakhir (dalam jutaan)
export const weeklySales = [
  { day: "Sen", value: 10.2 },
  { day: "Sel", value: 15.5 },
  { day: "Rab", value: 5 },
  { day: "Kam", value: 11.5 },
  { day: "Jum", value: 2.5 },
  { day: "Sab", value: 13.4 },
  { day: "Min", value: 8.6 },
];

export const soldCategories = [
  "Laptop Rp 10,2 Jt",
  "HP Rp 10,2 Jt",
  "Sparepart Rp 650.000",
  "Aksesoris Rp 650.000",
];

export const soldItems = Array.from({ length: 10 }, (_, i) => ({
  id: i + 1,
  name: "Lenovo IdeaPad Slim 3",
  spec: "Laptop, i3-12, 8/256 GB",
  qty: "1 Unit",
  price: "Rp 9.480.000",
}));

export const serviceSteps = ["Diterima", "Dicek Teknisi", "Menunggu Persetujuan", "Dikerjakan", "Siap Diambil"];

// Hanya SRV-2034 yang datanya ada di Figma; "-" berarti belum diisi.
const empty = { phone: "-", complaint: "-", technician: "-", work: "-", times: [] };

export const serviceDetails = {
  "SRV-2034": {
    unit: "Iphone 18", customer: "Ferdi", step: 2,
    detail: { phone: "0000-0000-0000", complaint: "Layar Pecah, Baterai Drop", technician: "Gani", work: "LCD Rusak, kabel flex robek, perlu di ganti", cost: "RP 500.000", times: ["Kemarin 15:00", "Kemarin 20:30"] },
  },
  "SRV-2035": { unit: "Lenovo Legion", customer: "Dearly", step: 2, detail: { ...empty, cost: "RP 800.000" } },
  "SRV-2036": { unit: "Iphone 15", customer: "Gani", step: 2, detail: { ...empty, cost: "RP 600.000" } },
  "SRV-2037": { unit: "Asus Rog", customer: "Lendra", step: 2, detail: { ...empty, cost: "RP 900.000" } },
  "SRV-2038": { unit: "Mac Book Air M5", customer: "Agus", step: 4, detail: { ...empty, cost: "RP 700.000" } },
};

export const categories = ["Semua", "HP", "Laptop", "Aksesoris", "Sparepart"];
export const payMethods = ["Tunai", "QRIS", "Transfer", "Cicilan", "E-Wallet", "Kartu Kredit"];

// [kategori, nama, keterangan, harga, stok]
const a55 = ["HP", "Samsung Galaxy A55", "Baru, 8/256", 5000000, 8];
export const products = [
  ["HP", "Iphone 13 128GB", "Second, Baterai 80%", 7000000, 2], a55, a55, a55,
  ["Laptop", "Asus VivoBook 14", "Second, i5-12, 16/512", 9589000, 3],
  ["Laptop", "Lenovo Ideapad 13", "Baru, i3-12, 8/512", 7299000, 5],
  ["Laptop", "Acer Aspire 5", "Second, i5-12, 16/512", 7000000, 0],
  ["Laptop", "Lenovo Legion 5", "Baru, i7-350, RTX 5070, 32/1TB", 7000000, 5],
  ["Aksesoris", "Charger 20W", "Original, Lightning", 100000, 9],
  ["Aksesoris", "Tempered Glass", "Universal, 6,7 inch", 40000, 15],
  ["Sparepart", "LCD Iphone 13", "OEM, Garansi 1 Bulan", 700000, 0],
  ["Sparepart", "Baterai Samsung Seri A", "Original", 300000, 7],
  ["Sparepart", "TeamGroup SSD 256GB", "Baru", 800000, 3],
  ["Sparepart", "KingStone Fury Ram 16GB DDR5", "Baru", 4350000, 20],
  ["Sparepart", "Adata NVME 512GB", "Baru", 1000000, 8],
  ["Sparepart", "SSD RX-7 512GB", "Baru", 750000, 8],
].map(([category, name, spec, price, stock], id) => ({ id, category, name, spec, price, stock }));

export const technicians = ["Lendra", "Dearly", "Gani", "Ferdi"];
export const complaints = ["Layar Pecah", "Baterai Drop", "Mati Total", "Lemot", "Tidak Bisa Charge"];

// [step, nomor, unit, keluhan, teknisi, biaya, lama menunggu]
export const serviceQueue = [
  [0, 234, "Iphone 18", "Layar Pecah, Baterai Drop", "Ferdinand BP"],
  [0, 235, "Macbook Air M5", "Baterai Drop", "Ferdi"],
  [0, 236, "Lenovo Legion 5", "Cleaning", "Dearly"],
  [0, 237, "Asus Rog G14", "Cleaning", "Lendra"],
  [0, 238, "Macbook Air M4", "Baterai Bermasalah", "Gani"],
  [0, 239, "Samsung Galaxy S24", "Layar Pecah", "Agus"],
  [0, 240, "Lenovo LOQ Essential", "Cleaning", "Budi"],
  [1, 222, "Oppo Reno 8", "Baterai Drop", "Ferdinand BP, Ferdi"],
  [1, 223, "Macbook Air M5", "Baterai Drop", "Ferdi"],
  [1, 224, "Asus TUF A15", "Cleaning", "Kenan, Dearly"],
  [1, 225, "Asus Rog G14", "Layar Pecah", "Ahmad, Lendra"],
  [1, 226, "Macbook Air M4", "Baterai Bermasalah", "Budi, Gani"],
  [2, 110, "MacBook Air M1", "Baterai Ganti", "Ferdinand BP, Ferdi", 1000000, "1 Hari"],
  [2, 111, "Asus VivoBook 14", "Layar Pecah", "Ferdinand BP, Ferdi", 800000, "3 Hari"],
  [2, 112, "Samsung Galaxy S24", "Layar Pecah", "Ferdinand BP, Ferdi", 1200000, "2 Hari"],
  [3, 115, "Xiaomi A15", "Baterai Drop", "Ferdinand BP, Ferdi", 1000000],
  [3, 116, "Redmi A15", "Ganti Layar", "Ferdinand BP, Ferdi", 500000],
  [4, 324, "Samsung A54", "Baterai Drop", "Ferdinand BP, Ferdi"],
  [4, 523, "Macbook Air M1", "Baterai Drop", "Ferdi"],
  [4, 532, "Asus TUF F15", "Cleaning", "Kenan, Dearly"],
].map(([step, no, unit, complaint, technician, cost, waiting]) => ({
  step, unit, waiting, code: `SRV-${String(no).padStart(4, "0")}`, customer: "Nama",
  detail: { phone: "-", complaint, technician, work: "-", cost: cost ? `RP ${cost.toLocaleString("id-ID")}` : "-", times: [] },
}));
