/** Peran kantor: pemilik area /admin. Driver dan penjual outlet punya layar sendiri (/driver, /outlet). */
const BACK_OFFICE_ROLES = ['admin', 'super admin', 'owner', 'kitchen'];

export function hasRole(roles: string[] | undefined, ...names: string[]): boolean {
  return !!roles?.some((r) => names.includes(r.toLowerCase()));
}

/** Laporan Penjualan; sama dengan peran di SalesReportController. */
export function canViewSalesReport(roles: string[] | undefined): boolean {
  return hasRole(roles, 'admin', 'super admin', 'owner');
}

/** HPP & laba; sama dengan RoleConstants.ProfitViewers di server. */
export function canViewProfit(roles: string[] | undefined): boolean {
  return hasRole(roles, 'super admin', 'owner');
}

export function isBackOffice(roles: string[] | undefined): boolean {
  return hasRole(roles, ...BACK_OFFICE_ROLES);
}

export function isDriver(roles: string[] | undefined): boolean {
  return hasRole(roles, 'driver');
}

/** Penjual outlet; outlet yang dijaga ditentukan admin dan dicek server. */
export function isOutletSeller(roles: string[] | undefined): boolean {
  return hasRole(roles, 'outlet');
}

/** Layar kerja petugas lapangan, dibuka otomatis setelah login. Null = pelanggan atau orang kantor. */
export function fieldStaffHome(roles: string[] | undefined): '/driver' | '/outlet' | null {
  if (isBackOffice(roles)) return null;
  return isDriver(roles) ? '/driver' : isOutletSeller(roles) ? '/outlet' : null;
}

/** Materi Pengetahuan diatur Admin & Super Admin (sama dengan KnowledgeController). */
export function canManageKnowledge(roles: string[] | undefined): boolean {
  return hasRole(roles, 'admin', 'super admin');
}
