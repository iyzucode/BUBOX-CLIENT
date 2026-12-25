import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';

import { ORDER_QUERY_KEYS } from '@/features/order/useOrders';
import { api } from '@/services/api';
import { ApiErrorBody } from '@/services/apiError';
import type { MenuCost, MenuCostItem } from '@/types/menuCost';

type ApiError = AxiosError<ApiErrorBody>;

const MENU_COSTS_KEY = ['menu-costs'] as const;

export const useMenuCosts = (enabled: boolean) =>
  useQuery<MenuCost[], ApiError>({
    queryKey: MENU_COSTS_KEY,
    queryFn: async () => (await api.get<MenuCost[]>('/MenuCost/GetMenuCosts')).data,
    enabled,
  });

export const useUpdateMenuCosts = () => {
  const queryClient = useQueryClient();
  return useMutation<{ message: string }, ApiError, MenuCostItem[]>({
    mutationFn: async (items) => (await api.put<{ message: string }>('/MenuCost/UpdateMenuCosts', { items })).data,
    // Laba di Laporan Penjualan ikut berubah (kuncinya di bawah ORDER_QUERY_KEYS.all)
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: MENU_COSTS_KEY }),
        queryClient.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.all }),
      ]),
  });
};
