/** Peran yang boleh melihat seluruh area admin; harus sama dengan OrderActor.IsDriverOnly di server. */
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

/** Hanya driver (tanpa peran kantor lain): di area admin cukup membuka Papan Antar miliknya. */
export function isDriverOnly(roles: string[] | undefined): boolean {
  return hasRole(roles, 'driver') && !hasRole(roles, ...BACK_OFFICE_ROLES);
}

/** Materi Pengetahuan diatur Admin & Super Admin (sama dengan KnowledgeController). */
export function canManageKnowledge(roles: string[] | undefined): boolean {
  return hasRole(roles, 'admin', 'super admin');
}
