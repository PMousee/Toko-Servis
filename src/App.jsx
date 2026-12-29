import { useState } from "react";
import Kasir from "./components/Kasir.jsx";
import Service from "./components/Service.jsx";
import Stock from "./components/Stock.jsx";
import Laporan from "./components/Laporan.jsx";
import { today } from "./store.js";
import Sidebar from "./components/Sidebar.jsx";
import Header from "./components/Header.jsx";
import StatsBar from "./components/StatsBar.jsx";
import ActionList from "./components/ActionList.jsx";
import WeeklyChart from "./components/WeeklyChart.jsx";
import SoldItems from "./components/SoldItems.jsx";

export default function App({ store, user, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [page, setPage] = useState("DashBoard");
  const [intake, setIntake] = useState(false);
  const [selectedDay, setSelectedDay] = useState(today);
  const [kasirCategory, setKasirCategory] = useState("Semua");
  const [kasirServiceCodes, setKasirServiceCodes] = useState([]);

  const sendServiceToKasir = (code) => {
    setKasirCategory("Servis");
    setKasirServiceCodes((prev) => (prev.includes(code) ? prev : [...prev, code]));
    setPage("Kasir");
  };

  return (
    <div className="admin-shell">
      <Sidebar
        user={user}
        onLogout={onLogout}
        isOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
        page={page}
        onNavigate={(next) => {
          setPage(next);
          setMenuOpen(false);
        }}
      />

      <main className="admin-main">
        {/* Disembunyikan, bukan dilepas, supaya keranjang dan status tidak hilang */}
        <div hidden={page !== "Kasir"}>
          <Kasir
            store={store}
            onMenuClick={() => setMenuOpen(true)}
            category={kasirCategory}
            setCategory={setKasirCategory}
            selectedServiceCodes={kasirServiceCodes}
            setSelectedServiceCodes={setKasirServiceCodes}
          />
        </div>
        <div hidden={page !== "Service"}>
          <Service
            store={store}
            intake={intake}
            setIntake={setIntake}
            onMenuClick={() => setMenuOpen(true)}
            onSendToKasir={sendServiceToKasir}
          />
        </div>
        <div hidden={page !== "Stock"}>
          <Stock store={store} onMenuClick={() => setMenuOpen(true)} />
        </div>
        <div hidden={page !== "Laporan"}>
          <Laporan store={store} onMenuClick={() => setMenuOpen(true)} />
        </div>
        <div hidden={page !== "DashBoard"}>
          <div className="dashboard-container">
            <Header
              onMenuClick={() => setMenuOpen(true)}
              onNewSale={() => {
                setKasirCategory("Semua");
                setPage("Kasir");
              }}
              onNewService={() => {
                setPage("Service");
                setIntake(true);
              }}
            />
            <StatsBar store={store} />

            <div className="dashboard-mid-grid">
              <ActionList store={store} onSendToKasir={sendServiceToKasir} />
              <WeeklyChart sales={store.sales} selectedDay={selectedDay} onSelect={setSelectedDay} />
            </div>

            <SoldItems dayLabel={selectedDay} sales={store.sales} />
          </div>
        </div>
      </main>
    </div>
  );
}
