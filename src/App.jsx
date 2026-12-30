import { useState } from "react";
import Kasir from "./components/Kasir.jsx";
import Service from "./components/Service.jsx";
import Stock from "./components/Stock.jsx";
import Pelanggan from "./components/Pelanggan.jsx";
import Laporan from "./components/Laporan.jsx";
import { today } from "./store.js";
import { canAccessPage, isAdminRole } from "./lib/roles.js";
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
  const [prefillAccountCustomer, setPrefillAccountCustomer] = useState(null);

  const role = user?.role;
  const canKasir = canAccessPage(role, "Kasir");
  const canService = canAccessPage(role, "Service");
  const canStock = canAccessPage(role, "Stock");
  const canPelanggan = canAccessPage(role, "Pelanggan");
  const canLaporan = canAccessPage(role, "Laporan");
  const canDeleteStock = isAdminRole(role);

  const activePage = canAccessPage(role, page) ? page : "DashBoard";

  const navigate = (next) => {
    if (!canAccessPage(role, next)) return;
    setPage(next);
    setMenuOpen(false);
  };

  const sendServiceToKasir = (code) => {
    if (!canKasir) return;
    setKasirCategory("Servis");
    setKasirServiceCodes((prev) => (prev.includes(code) ? prev : [...prev, code]));
    setPage("Kasir");
  };

  const openPendingOrdersInKasir = () => {
    if (!canKasir) return;
    setKasirCategory("Pesanan");
    setPage("Kasir");
  };

  const openCreateCustomerAccount = (ticket) => {
    if (!canPelanggan || !ticket) return;
    setPrefillAccountCustomer({
      id: `ticket:${ticket.id}`,
      hasAccount: false,
      full_name: ticket.customer || "",
      phone: ticket.detail?.phone && ticket.detail.phone !== "-" ? ticket.detail.phone : "",
      city: "Bandung",
      address: "",
      ticketIds: ticket.id ? [ticket.id] : [],
      recentServices: [{ code: ticket.code }],
    });
    setPage("Pelanggan");
  };

  return (
    <div className="admin-shell">
      <Sidebar
        user={user}
        onLogout={onLogout}
        isOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
        page={activePage}
        onNavigate={navigate}
      />

      <main className="admin-main">
        {/* Disembunyikan, bukan dilepas, supaya keranjang dan status tidak hilang */}
        {canKasir && (
          <div hidden={activePage !== "Kasir"}>
            <Kasir
              store={store}
              onMenuClick={() => setMenuOpen(true)}
              category={kasirCategory}
              setCategory={setKasirCategory}
              selectedServiceCodes={kasirServiceCodes}
              setSelectedServiceCodes={setKasirServiceCodes}
            />
          </div>
        )}
        {canService && (
          <div hidden={activePage !== "Service"}>
            <Service
              store={store}
              intake={intake}
              setIntake={setIntake}
              onMenuClick={() => setMenuOpen(true)}
              onSendToKasir={canKasir ? sendServiceToKasir : undefined}
              onCreateAccount={canPelanggan ? openCreateCustomerAccount : undefined}
            />
          </div>
        )}
        {canStock && (
          <div hidden={activePage !== "Stock"}>
            <Stock store={store} canDelete={canDeleteStock} onMenuClick={() => setMenuOpen(true)} />
          </div>
        )}
        {canPelanggan && (
          <div hidden={activePage !== "Pelanggan"}>
            <Pelanggan
              onMenuClick={() => setMenuOpen(true)}
              canDelete={user?.role === "super_admin"}
              liveTick={store.liveTick}
              prefillAccountCustomer={prefillAccountCustomer}
              onClearPrefill={() => setPrefillAccountCustomer(null)}
              onAccountCreated={() => store.refresh()}
            />
          </div>
        )}
        {canLaporan && (
          <div hidden={activePage !== "Laporan"}>
            <Laporan store={store} onMenuClick={() => setMenuOpen(true)} />
          </div>
        )}
        <div hidden={activePage !== "DashBoard"}>
          <div className="dashboard-container">
            <Header
              onMenuClick={() => setMenuOpen(true)}
              onNewSale={
                canKasir
                  ? () => {
                      setKasirCategory("Semua");
                      setPage("Kasir");
                    }
                  : undefined
              }
              onNewService={
                canService
                  ? () => {
                      setPage("Service");
                      setIntake(true);
                    }
                  : undefined
              }
            />
            <StatsBar store={store} />

            <div className="dashboard-mid-grid">
              <ActionList
                store={store}
                canKasir={canKasir}
                canService={canService}
                canStock={canStock}
                onSendToKasir={canKasir ? sendServiceToKasir : undefined}
                onOpenPendingOrders={canKasir ? openPendingOrdersInKasir : undefined}
                onCreateAccount={canPelanggan ? openCreateCustomerAccount : undefined}
              />
              <WeeklyChart sales={store.sales} selectedDay={selectedDay} onSelect={setSelectedDay} />
            </div>

            <SoldItems dayLabel={selectedDay} sales={store.sales} />
          </div>
        </div>
      </main>
    </div>
  );
}
