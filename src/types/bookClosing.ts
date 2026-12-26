import type { SalesReport, SalesTotals } from '@/types/salesReport';

export interface BookClosingTotals {
  period: SalesTotals;
  /** Perubahan pada periode yang sudah ditutup sebelumnya; null = tidak ada. */
  adjustment: SalesTotals | null;
  /** period + adjustment */
  result: SalesTotals;
}

/** Angka periode berikutnya bila ditutup sekarang. Tanggal = yyyy-MM-dd. */
export interface BookClosingDraft {
  dateFrom: string;
  dateTo: string;
  maxDateTo: string;
  totals: BookClosingTotals;
  report: SalesReport;
  /** Harus kosong sebelum buku bisa ditutup. */
  menusWithoutCost: string[];
  paymentsToReview: number;
}

export interface BookClosingPreview {
  /** Terisi = belum ada yang bisa ditutup; draft null. */
  unavailableReason: string | null;
  draft: BookClosingDraft | null;
}

export interface CloseBookPayload {
  dateFrom: string;
  dateTo: string;
  /** Angka yang dilihat di pratinjau; server menolak bila sudah berubah. */
  expectedNetSales: number;
  expectedGrossProfit: number;
  note?: string;
}

export interface BookClosing {
  id: string;
  dateFrom: string;
  dateTo: string;
  totals: BookClosingTotals;
  note: string | null;
  closedAt: string;
  closedByName: string;
  /** Terisi = dibatalkan; hanya riwayat. */
  reopenedAt: string | null;
  reopenedByName: string | null;
  reopenReason: string | null;
  canReopen: boolean;
}

export interface BookClosingDetail {
  closing: BookClosing;
  report: SalesReport;
}
