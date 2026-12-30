import { fieldStaffHome, isDriver, isOutletSeller } from '@/features/auth/roles';

/**
 * Tujuan setelah login (parameter ?redirect=… di /login).
 * Hanya halaman dalam daftar ini yang diterima, supaya parameter URL
 * tidak bisa dipakai mengarahkan pengguna ke tempat lain.
 */
const ALLOWED_REDIRECTS = ['/order', '/orders', '/driver', '/outlet'] as const;

export type LoginRedirect = (typeof ALLOWED_REDIRECTS)[number];

export function resolveLoginRedirect(value: unknown): LoginRedirect | '/' {
  return typeof value === 'string' && (ALLOWED_REDIRECTS as readonly string[]).includes(value)
    ? (value as LoginRedirect)
    : '/';
}

/** Halaman setelah login: yang tadi ingin dibuka, atau layar kerja petugas lapangan, atau Beranda. */
export function loginDestination(redirect: unknown, roles: string[] | undefined): LoginRedirect | '/' {
  const target = resolveLoginRedirect(redirect);
  const allowed =
    target === '/driver' ? isDriver(roles) : target === '/outlet' ? isOutletSeller(roles) : target !== '/';
  return allowed ? target : fieldStaffHome(roles) ?? '/';
}
