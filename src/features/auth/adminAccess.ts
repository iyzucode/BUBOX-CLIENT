import { canManageKnowledge, canViewProfit, canViewSalesReport, hasRole, isBackOffice } from '@/features/auth/roles';

type Roles = string[] | undefined;

const isManager = (roles: Roles) => hasRole(roles, 'admin', 'super admin');

/**
 * Layar admin yang hanya untuk peran tertentu; mengikuti [Authorize] di server (server tetap penjaga datanya).
 * Yang tidak terdaftar boleh dibuka semua peran kantor (Admin, Super Admin, Owner, Kitchen).
 */
const SCREEN_ACCESS: Record<string, (roles: Roles) => boolean> = {
  '/admin/kitchen-validation': isManager,
  '/admin/sales-report': canViewSalesReport,
  '/admin/menu-costs': canViewProfit,
  '/admin/book-closing': canViewProfit,
  '/admin/book-closing-detail': canViewProfit,
  '/admin/delivery-areas': isManager,
  '/admin/delivery-zones': isManager,
  '/admin/outlets': isManager,
  '/admin/outlet-form': isManager,
  '/admin/home-content': isManager,
  '/admin/knowledge': canManageKnowledge,
  '/admin/vouchers': isManager,
  '/admin/voucher-form': isManager,
  '/admin/settings': isManager,
  '/admin/cutoff': isManager,
  '/admin/payment': isManager,
};

export function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

/** Punya peran kantor. Tanpa ini (termasuk driver & penjual outlet), seluruh /admin tampil sebagai halaman yang tidak ditemukan. */
export function hasAdminAccess(roles: Roles): boolean {
  return isBackOffice(roles);
}

/** Boleh membuka layar admin ini. */
export function canOpenAdminPath(pathname: string, roles: Roles): boolean {
  if (!hasAdminAccess(roles)) return false;
  const path = pathname.replace(/\/+$/, '');
  return SCREEN_ACCESS[path]?.(roles) ?? true;
}
