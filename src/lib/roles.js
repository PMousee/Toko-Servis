export const STAFF_ROLES = ["super_admin", "admin", "kasir", "teknisi"];
export const ADMIN_ROLES = ["super_admin", "admin"];
export const KASIR_ROLES = ["super_admin", "admin", "kasir"];
export const SERVICE_ROLES = ["super_admin", "admin", "teknisi"];
export const ALL_ROLES = ["super_admin", "admin", "kasir", "teknisi", "pelanggan"];

export const ROLE_LABELS = {
  super_admin: "Super Admin (Developer)",
  admin: "Admin",
  kasir: "Kasir",
  teknisi: "Teknisi",
  pelanggan: "Pelanggan",
};

export const ROLE_ALLOWED_PAGES = {
  super_admin: ["DashBoard", "Kasir", "Service", "Stock", "Pelanggan", "Laporan"],
  admin: ["DashBoard", "Kasir", "Service", "Stock", "Pelanggan", "Laporan"],
  kasir: ["DashBoard", "Kasir", "Stock"],
  teknisi: ["DashBoard", "Service"],
  pelanggan: [],
};

export function normalizeRole(raw) {
  return ALL_ROLES.includes(raw) ? raw : "pelanggan";
}

export function isStaffRole(role) {
  return STAFF_ROLES.includes(role);
}

export function isAdminRole(role) {
  return ADMIN_ROLES.includes(role);
}

export function canAccessPage(role, page) {
  return (ROLE_ALLOWED_PAGES[role] || []).includes(page);
}
