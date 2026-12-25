import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AxiosError } from 'axios';

import { ORDER_QUERY_KEYS } from '@/features/order/useOrders';
import { api } from '@/services/api';
import { ApiErrorBody } from '@/services/apiError';
import { saveBlobResponse } from '@/services/download';
import type { SalesReport, SalesReportParams } from '@/types/salesReport';

/** Di bawah ORDER_QUERY_KEYS.all, sehingga ikut diperbarui saat refund ditandai atau hari kirim dibatalkan. */
export const useSalesReport = (params: SalesReportParams, enabled: boolean) =>
  useQuery<SalesReport, AxiosError<ApiErrorBody>>({
    queryKey: [...ORDER_QUERY_KEYS.all, 'sales-report', params],
    queryFn: async () => (await api.get<SalesReport>('/SalesReport/GetReport', { params })).data,
    enabled,
    placeholderData: keepPreviousData,
  });

export const downloadSalesReport = async (params: SalesReportParams) =>
  saveBlobResponse(
    await api.get<Blob>('/SalesReport/Export', { params, responseType: 'blob' }),
    `laporan-penjualan_${params.dateFrom}_${params.dateTo}.xlsx`
  );
