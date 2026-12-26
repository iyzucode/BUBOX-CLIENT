import { addDaysKey } from '@/features/order/adminBoardUtils';
import { formatDateRange, formatRupiah, formatShortDate } from '@/features/order/orderStatus';
import type { SalesDaily } from '@/types/salesReport';

/** Lebih panjang dari ini, grafik digabung per 7 hari agar kolomnya tetap terbaca. */
const MAX_DAILY_COLUMNS = 45;

export interface TrendPoint {
  key: string;
  /** Label sumbu, mis. "6 Nov". */
  axisLabel: string;
  /** Judul tooltip & tabel, mis. "Jum, 6 Nov" atau "1 – 7 Nov". */
  title: string;
  netSales: number;
  orders: number;
  portions: number;
  grossProfit: number | null;
}

/** Baris harian → titik grafik; periode panjang digabung per 7 hari sejak tanggal awal. */
export function toTrendPoints(daily: SalesDaily[]): { points: TrendPoint[]; weekly: boolean } {
  const weekly = daily.length > MAX_DAILY_COLUMNS;
  const size = weekly ? 7 : 1;
  const points: TrendPoint[] = [];
  for (let i = 0; i < daily.length; i += size) {
    const group = daily.slice(i, i + size);
    const first = group[0].date;
    const last = group[group.length - 1].date;
    points.push({
      key: first,
      axisLabel: formatDateRange(first, first),
      title: first === last ? formatShortDate(first) : formatDateRange(first, last),
      netSales: group.reduce((sum, d) => sum + d.netSales, 0),
      orders: group.reduce((sum, d) => sum + d.orders, 0),
      portions: group.reduce((sum, d) => sum + d.portions, 0),
      grossProfit: group[0].grossProfit === null ? null : group.reduce((sum, d) => sum + (d.grossProfit ?? 0), 0),
    });
  }
  return { points, weekly };
}

/** Garis sumbu Y berjarak bulat (1/2/5 × 10ⁿ) yang selalu memuat nol dan seluruh nilai. */
export function niceTicks(min: number, max: number, target = 4): number[] {
  const low = Math.min(0, min);
  const high = Math.max(0, max);
  const span = high - low || 1;
  const raw = span / target;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, ([1, 2, 5, 10].find((m) => m * power >= raw) ?? 10) * power);
  const ticks: number[] = [];
  for (let v = Math.floor(low / step); v <= Math.ceil(high / step); v++) ticks.push(v * step);
  return ticks;
}

/** Rupiah ringkas untuk sumbu grafik: 1500000 → "1,5 jt". */
export function formatCompactRupiah(value: number): string {
  const abs = Math.abs(value);
  const short = (n: number, unit: string) =>
    `${n.toLocaleString('id-ID', { maximumFractionDigits: 1 })} ${unit}`;
  if (abs >= 1e9) return short(value / 1e9, 'M');
  if (abs >= 1e6) return short(value / 1e6, 'jt');
  if (abs >= 1e3) return short(value / 1e3, 'rb');
  return String(value);
}

/** Rupiah bertanda minus di depan: −Rp 25.000. */
export const formatSignedRupiah = (value: number) =>
  value < 0 ? `−${formatRupiah(-value)}` : formatRupiah(value || 0); // || 0: −0 tidak tampil sebagai "-0"

/** Periode beserta tahunnya: "1 – 31 Okt 2026", "20 Des 2026 – 5 Jan 2027", atau "6 Nov 2026". */
export const formatPeriod = (from: string, to: string) => {
  const [y1, y2] = [from.slice(0, 4), to.slice(0, 4)];
  return y1 === y2
    ? `${formatDateRange(from, to)} ${y1}`
    : `${formatDateRange(from, from)} ${y1} – ${formatDateRange(to, to)} ${y2}`;
};

/** Laba terhadap penjualan, mis. "45%"; "–" bila tidak ada penjualan. */
export const formatMargin = (profit: number, sales: number) =>
  sales <= 0 ? '–' : `${Math.round((profit / sales) * 100)}%`.replace('-', '−');

export type ChangeDirection = 'up' | 'down' | 'same';

/** Perubahan terhadap periode sebelumnya; null bila pembandingnya nol / minus (persen tidak bermakna). */
export function changeFrom(current: number, previous: number): { percent: number; direction: ChangeDirection } | null {
  if (previous <= 0) return null;
  const percent = Math.round(((current - previous) / previous) * 100);
  return { percent: Math.abs(percent), direction: percent > 0 ? 'up' : percent < 0 ? 'down' : 'same' };
}

export interface PeriodPreset {
  key: string;
  label: string;
  from: string;
  to: string;
}

/** Pilihan cepat laporan; semuanya berakhir paling lambat hari ini. */
export function periodPresets(today: string): PeriodPreset[] {
  const firstOfMonth = `${today.slice(0, 8)}01`;
  const lastMonthEnd = addDaysKey(firstOfMonth, -1);
  return [
    { key: 'today', label: 'Hari ini', from: today, to: today },
    { key: 'yesterday', label: 'Kemarin', from: addDaysKey(today, -1), to: addDaysKey(today, -1) },
    { key: 'last7', label: '7 hari terakhir', from: addDaysKey(today, -6), to: today },
    { key: 'last30', label: '30 hari terakhir', from: addDaysKey(today, -29), to: today },
    { key: 'thisMonth', label: 'Bulan ini', from: firstOfMonth, to: today },
    { key: 'lastMonth', label: 'Bulan lalu', from: `${lastMonthEnd.slice(0, 8)}01`, to: lastMonthEnd },
  ];
}
