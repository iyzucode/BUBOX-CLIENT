import { useDailyDeliveries } from '@/features/order/useOrders';
import { useAuthStore } from '@/store/useAuthStore';

/** Kiriman satu tanggal milik driver yang sedang masuk. */
export function useMyDeliveries(date: string) {
  const userId = useAuthStore((s) => s.user?.id);
  const { data, isPending, isFetching, error, refetch } = useDailyDeliveries(date);
  // Server sudah menyaring untuk driver; admin / dapur yang juga driver menerima semua kiriman
  const days = (data?.deliveries ?? []).filter((d) => d.driverUserId === userId);
  return { days, isPending, isFetching, error, refetch: () => void refetch() };
}
