import { usePathname, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { isDriverOnly } from '@/features/auth/roles';
import { useAuthStore } from '@/store/useAuthStore';

export const DRIVER_HOME = '/admin/delivery-board';

/** Driver yang membuka layar admin lain diarahkan ke Papan Antar (server juga menolak datanya). */
export function useDriverAreaRedirect() {
  const router = useRouter();
  const pathname = usePathname();
  const driverOnly = useAuthStore((s) => isDriverOnly(s.user?.roles));
  const outside = driverOnly && (pathname === '/admin' || pathname.startsWith('/admin/')) && pathname !== DRIVER_HOME;

  useEffect(() => {
    if (outside) router.replace(DRIVER_HOME);
  }, [outside, router]);
}
