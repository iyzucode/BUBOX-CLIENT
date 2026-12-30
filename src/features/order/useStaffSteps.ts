import { bulkResultMessage } from '@/features/order/adminBoardUtils';
import { cashReceivedConfirm } from '@/features/order/orderStatus';
import { useBulkDayStatus } from '@/features/order/useAdminBoard';
import { useUpdateDayStatus } from '@/features/order/useOrders';
import { getApiErrorMessage } from '@/services/apiError';
import type { DailyOrderDay, OrderDayStatusCode } from '@/types/order';
import { confirmAction, showAlert } from '@/utils/alert';

/** Langkah status dari layar driver & outlet, satu per satu atau sekaligus. Server mengecek lagi siapa yang boleh. */
export function useStaffSteps() {
  const single = useUpdateDayStatus();
  const bulk = useBulkDayStatus();

  /** Langkah awal (berangkat / diterima di outlet): langsung tersimpan. */
  const advance = (day: DailyOrderDay, statusCode: OrderDayStatusCode, onSaved?: () => void) =>
    single.mutate(
      { orderDayId: day.orderDayId, statusCode },
      {
        onSuccess: onSaved,
        onError: (error) => showAlert('Gagal Memperbarui', getApiErrorMessage(error, 'Status tidak dapat diubah.'), { tone: 'error' }),
      }
    );

  /** Langkah terakhir (terkirim / diambil): tidak bisa dibatalkan, jadi selalu dikonfirmasi; COD sekaligus konfirmasi uang. */
  const finish = async (day: DailyOrderDay, statusCode: 'DELIVERED' | 'PICKED_UP', onSaved?: () => void) => {
    const name = day.address?.recipientName ?? day.customerName;
    const [title, message] =
      day.cashDue != null
        ? cashReceivedConfirm(day.cashDue, name)
        : statusCode === 'DELIVERED'
          ? ['Pesanan Sudah Terkirim?', `Pesanan ${name} akan ditandai terkirim dan tidak bisa dikembalikan.`]
          : ['Pesanan Sudah Diambil?', `Pesanan ${name} akan ditandai sudah diambil dan tidak bisa dikembalikan.`];
    const confirmText = day.cashDue != null ? 'Uang diterima' : statusCode === 'DELIVERED' ? 'Ya, terkirim' : 'Ya, diambil';
    if (await confirmAction(title, message, { confirmText, tone: 'info' })) advance(day, statusCode, onSaved);
  };

  const advanceAll = async (days: DailyOrderDay[], statusCode: OrderDayStatusCode, title: string, message: string, doneText: string) => {
    if (!(await confirmAction(title, message, { confirmText: 'Ya, semua', tone: 'info' }))) return;
    bulk.mutate(
      { orderDayIds: days.map((d) => d.orderDayId), statusCode },
      {
        onSuccess: (res) => {
          if (res.failed.length > 0) {
            showAlert('Sebagian Gagal', bulkResultMessage(res.succeeded, res.failed, doneText), { tone: 'warning' });
          }
        },
        onError: (error) => showAlert('Gagal Memperbarui', getApiErrorMessage(error, 'Status tidak dapat diubah.'), { tone: 'error' }),
      }
    );
  };

  return {
    advance,
    finish,
    advanceAll,
    busyId: single.isPending ? single.variables?.orderDayId : undefined,
    bulkBusy: bulk.isPending,
    locked: single.isPending || bulk.isPending,
  };
}

/** Peran baru diberikan admin tapi sesi lama masih dipakai: tokennya belum memuat peran itu. */
export function staffLoadError(error: { response?: { status?: number } } | null, fallback: string): string | null {
  if (!error) return null;
  return error.response?.status === 403
    ? 'Akses Anda baru saja diubah admin. Keluar lalu masuk lagi dari menu profil.'
    : getApiErrorMessage(error, fallback);
}
