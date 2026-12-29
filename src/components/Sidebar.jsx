import { BarChart3, LayoutDashboard, Package, ShoppingCart, Wrench } from "lucide-react";
import Logo from "./Logo.jsx";

const navItems = [
  { label: "DashBoard", icon: LayoutDashboard },
  { label: "Kasir", icon: ShoppingCart },
  { label: "Service", icon: Wrench },
  { label: "Stock", icon: Package },
  { label: "Laporan", icon: BarChart3 },
];

function NavButton({ label, icon: Icon, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`sidebar__nav-btn ${active ? "sidebar__nav-btn--active" : ""}`}
    >
      <Icon className="sidebar__nav-icon" strokeWidth={1.8} />
      <span>{label}</span>
    </button>
  );
}

export default function Sidebar({ user, isOpen, onClose, page, onNavigate, onLogout }) {
  return (
    <>
      {/* Overlay (mobile) */}
      {isOpen && (
        <div
          className="sidebar-overlay"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside className={`sidebar ${isOpen ? "sidebar--open" : ""}`}>
        {/* Toko */}
        <div className="sidebar__brand">
          <Logo />
          <div className="sidebar__brand-text">
            <p className="sidebar__store-name">NexService</p>
            <p className="sidebar__store-tag">Toko Dan Service Gadget</p>
          </div>
        </div>

        {/* Navigasi */}
        <nav className="sidebar__nav">
          {navItems.map((item) => (
            <NavButton
              key={item.label}
              {...item}
              active={page === item.label}
              onClick={() => ["DashBoard", "Kasir", "Service", "Stock", "Laporan"].includes(item.label) && onNavigate(item.label)}
            />
          ))}
        </nav>

        {/* Kasir yang login */}
        <div className="sidebar__footer">
          <p>Masuk Sebagai {user?.name || "Admin"}</p>
          <button type="button" onClick={onLogout} className="sidebar__logout">Keluar</button>
        </div>
      </aside>
    </>
  );
}
