import type { FulfillmentType } from '@/types/order';

/** Parameter GET /SalesReport/GetReport & Export. Tanggal = yyyy-MM-dd; fulfillment kosong = semua. */
export interface SalesReportParams {
  dateFrom: string;
  dateTo: string;
  fulfillment?: FulfillmentType;
}

export interface SalesTotals {
  orders: number;
  /** Porsi menurut tanggal kirim; angka lain menurut tanggal bayar / refund. */
  portions: number;
  menuSales: number;
  discount: number;
  refund: number;
  /** menuSales − discount − refund */
  netSales: number;
  averageOrder: number;
  deliveryFee: number;
  serviceFee: number;
  tax: number;
  /** netSales + deliveryFee + serviceFee + tax */
  totalReceived: number;
  /** HPP & laba: null bila bukan Owner / Super Admin. */
  cost: number | null;
  /** netSales − cost */
  grossProfit: number | null;
}

export interface SalesDaily {
  date: string;
  orders: number;
  portions: number;
  menuSales: number;
  discount: number;
  refund: number;
  netSales: number;
  grossProfit: number | null;
}

export interface SalesMenu {
  menuId: string;
  menuName: string;
  categoryName: string;
  portions: number;
  sales: number;
  isActive: boolean;
  /** sales − HPP sebelum voucher; null = tidak berhak, atau ada porsi yang HPP-nya belum diisi. */
  grossProfit: number | null;
}

export interface SalesReport {
  dateFrom: string;
  dateTo: string;
  previousFrom: string;
  previousTo: string;
  current: SalesTotals;
  previous: SalesTotals;
  daily: SalesDaily[];
  menus: SalesMenu[];
  pendingRefundDays: number;
  pendingRefundAmount: number;
  estimatedRefunds: number;
  /** null = tidak berhak melihat laba. */
  portionsWithoutCost: number | null;
}
