import { BarChart3, LayoutDashboard, Package, ShoppingCart, Users, Wrench } from "lucide-react";
import Logo from "./Logo.jsx";
import { canAccessPage, ROLE_LABELS } from "../lib/roles.js";

const navItems = [
  { label: "DashBoard", icon: LayoutDashboard },
  { label: "Kasir", icon: ShoppingCart },
  { label: "Service", icon: Wrench },
  { label: "Stock", icon: Package },
  { label: "Pelanggan", icon: Users },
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
  const allowedNavItems = navItems.filter((item) => canAccessPage(user?.role, item.label));
  const roleLabel = ROLE_LABELS[user?.role] || "Staff";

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
          {allowedNavItems.map((item) => (
            <NavButton
              key={item.label}
              {...item}
              active={page === item.label}
              onClick={() => onNavigate(item.label)}
            />
          ))}
        </nav>

        {/* Akun yang login */}
        <div className="sidebar__footer">
          <p>Masuk Sebagai {user?.name || roleLabel}</p>
          <p style={{ fontSize: "0.75rem", opacity: 0.75, marginTop: "0.15rem" }}>{roleLabel}</p>
          <button type="button" onClick={onLogout} className="sidebar__logout">Keluar</button>
        </div>
      </aside>
    </>
  );
}
