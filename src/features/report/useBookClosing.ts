import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';

import { ORDER_QUERY_KEYS } from '@/features/order/useOrders';
import { api } from '@/services/api';
import { ApiErrorBody } from '@/services/apiError';
import { saveBlobResponse } from '@/services/download';
import type { BookClosing, BookClosingDetail, BookClosingPreview, CloseBookPayload } from '@/types/bookClosing';

type ApiError = AxiosError<ApiErrorBody>;

/** Di bawah ORDER_QUERY_KEYS.all: pratinjau ikut diperbarui saat pesanan, refund, atau HPP berubah. */
const KEY = [...ORDER_QUERY_KEYS.all, 'book-closing'] as const;

/** dateTo kosong = pilihan server (akhir bulan, paling lambat kemarin). */
export const useBookClosingPreview = (dateTo: string | undefined, enabled: boolean) =>
  useQuery<BookClosingPreview, ApiError>({
    queryKey: [...KEY, 'preview', dateTo],
    queryFn: async () => (await api.get<BookClosingPreview>('/BookClosing/GetPreview', { params: { dateTo } })).data,
    enabled,
    placeholderData: keepPreviousData,
  });

export const useBookClosings = (enabled: boolean) =>
  useQuery<BookClosing[], ApiError>({
    queryKey: [...KEY, 'list'],
    queryFn: async () => (await api.get<BookClosing[]>('/BookClosing/GetClosings')).data,
    enabled,
  });

export const useBookClosing = (id: string | undefined, enabled: boolean) =>
  useQuery<BookClosingDetail, ApiError>({
    queryKey: [...KEY, 'detail', id],
    queryFn: async () => (await api.get<BookClosingDetail>('/BookClosing/GetClosing', { params: { id } })).data,
    enabled: enabled && !!id,
  });

/** Gagal pun dimuat ulang: penolakan biasanya berarti angkanya sudah berubah. */
const useClosingMutation = <T>(path: string, onDone?: () => void) => {
  const queryClient = useQueryClient();
  return useMutation<{ message: string }, ApiError, T>({
    mutationFn: async (payload) => (await api.post<{ message: string }>(path, payload)).data,
    onSuccess: onDone,
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
};

/** onClosed dijalankan sebelum data dimuat ulang, agar tanggal akhir periode lama tidak dipakai lagi. */
export const useCloseBook = (onClosed: () => void) => useClosingMutation<CloseBookPayload>('/BookClosing/Close', onClosed);
export const useReopenBook = () => useClosingMutation<{ id: string; reason: string }>('/BookClosing/Reopen');

export const downloadBookClosing = async (closing: BookClosing) =>
  saveBlobResponse(
    await api.get<Blob>('/BookClosing/Export', { params: { id: closing.id }, responseType: 'blob' }),
    `tutup-buku_${closing.dateFrom}_${closing.dateTo}.xlsx`
  );
