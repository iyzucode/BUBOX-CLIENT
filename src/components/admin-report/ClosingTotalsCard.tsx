import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { ReportCard } from '@/components/admin-report/ReportCard';
import { ThemedText } from '@/components/themed-text';
import { formatMargin, formatSignedRupiah } from '@/features/report/salesReportUtils';
import { useTheme } from '@/hooks/use-theme';
import type { BookClosingTotals } from '@/types/bookClosing';
import type { SalesTotals } from '@/types/salesReport';

const count = (n: number) => n.toLocaleString('id-ID').replace('-', '−');

const ROWS: { label: string; value: (t: SalesTotals) => string; total?: boolean; noAdjustment?: boolean }[] = [
  { label: 'Pesanan lunas', value: (t) => count(t.orders) },
  { label: 'Porsi terjual', value: (t) => count(t.portions) },
  { label: 'Harga menu', value: (t) => formatSignedRupiah(t.menuSales) },
  { label: 'Potongan voucher', value: (t) => formatSignedRupiah(-t.discount) },
  { label: 'Refund', value: (t) => formatSignedRupiah(-t.refund) },
  { label: 'Penjualan bersih', value: (t) => formatSignedRupiah(t.netSales), total: true },
  { label: 'HPP menu', value: (t) => formatSignedRupiah(-(t.cost ?? 0)) },
  { label: 'Laba kotor', value: (t) => formatSignedRupiah(t.grossProfit ?? 0), total: true },
  { label: 'Margin', value: (t) => formatMargin(t.grossProfit ?? 0, t.netSales), noAdjustment: true },
  { label: 'Ongkir', value: (t) => formatSignedRupiah(t.deliveryFee) },
  { label: 'Biaya layanan', value: (t) => formatSignedRupiah(t.serviceFee) },
  { label: 'Pajak', value: (t) => formatSignedRupiah(t.tax) },
  { label: 'Total diterima', value: (t) => formatSignedRupiah(t.totalReceived), total: true },
];

/** Angka tutup buku. Bila ada penyesuaian periode lalu: tiga kolom (periode ini, penyesuaian, hasil). */
export const ClosingTotalsCard: React.FC<{ title: string; totals: BookClosingTotals; style?: StyleProp<ViewStyle> }> = ({ title, totals, style }) => {
  const theme = useTheme();
  const { period, adjustment, result } = totals;

  return (
    <ReportCard
      style={style}
      title={title}
      subtitle={
        adjustment
          ? 'Penyesuaian = perubahan pada periode yang sudah ditutup, mis. hari kirim yang baru dibatalkan.'
          : 'Uang menurut tanggal bayar dan tanggal refund, porsi menurut tanggal kirim.'
      }
    >
      <View>
        {adjustment ? (
          <View style={styles.row}>
            <View style={styles.label} />
            {['Periode ini', 'Penyesuaian', 'Hasil'].map((h) => (
              <ThemedText key={h} style={[styles.value, styles.head, { color: theme.textSecondary }]}>{h}</ThemedText>
            ))}
          </View>
        ) : null}
        {ROWS.map((r) => {
          const color = { color: r.total ? theme.text : theme.textSecondary };
          return (
            <View key={r.label} style={[styles.row, r.total && { borderTopWidth: 1, borderTopColor: theme.border }]}>
              <ThemedText style={[styles.label, r.total && styles.bold, color]}>{r.label}</ThemedText>
              {adjustment ? (
                <>
                  <ThemedText style={[styles.value, color]}>{r.value(period)}</ThemedText>
                  <ThemedText style={[styles.value, color]}>{r.noAdjustment ? '' : r.value(adjustment)}</ThemedText>
                </>
              ) : null}
              <ThemedText style={[styles.value, r.total && styles.bold, { color: theme.text }]}>{r.value(result)}</ThemedText>
            </View>
          );
        })}
      </View>
    </ReportCard>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, paddingVertical: 7 },
  label: { flex: 1, fontSize: 14 },
  value: { width: 130, fontSize: 14, textAlign: 'right', fontVariant: ['tabular-nums'] },
  head: { fontSize: 13, fontWeight: '600' },
  bold: { fontWeight: '700' },
});
