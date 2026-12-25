import React from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AdminIcon } from '@/components/ui/AdminIcon';
import { formatRupiah } from '@/features/order/orderStatus';
import { changeFrom, formatMargin, formatSignedRupiah } from '@/features/report/salesReportUtils';
import { useTheme } from '@/hooks/use-theme';
import type { SalesReport } from '@/types/salesReport';

/** Empat angka utama periode ini, masing-masing dibandingkan dengan periode sebelumnya yang sama panjang. */
export const SalesKpis: React.FC<{ report: SalesReport }> = ({ report }) => {
  const theme = useTheme();
  const { current, previous } = report;
  const count = (n: number) => n.toLocaleString('id-ID');
  const cards = [
    { label: 'Penjualan bersih', now: current.netSales, before: previous.netSales, format: formatSignedRupiah, note: 'Harga menu − voucher − refund' },
    ...(current.grossProfit !== null && previous.grossProfit !== null
      ? [{
          label: 'Laba kotor',
          now: current.grossProfit,
          before: previous.grossProfit,
          format: formatSignedRupiah,
          note: `Margin ${formatMargin(current.grossProfit, current.netSales)}${report.portionsWithoutCost ? ' · HPP belum lengkap' : ''}`,
        }]
      : []),
    { label: 'Pesanan lunas', now: current.orders, before: previous.orders, format: count, note: 'Menurut tanggal bayar' },
    { label: 'Rata-rata per pesanan', now: current.averageOrder, before: previous.averageOrder, format: formatRupiah, note: 'Setelah voucher, sebelum refund' },
    { label: 'Porsi terjual', now: current.portions, before: previous.portions, format: count, note: 'Menurut tanggal kirim' },
  ];

  return (
    <View style={styles.row}>
      {cards.map((c) => {
        const change = changeFrom(c.now, c.before);
        const color = !change || change.direction === 'same' ? theme.textSecondary : change.direction === 'up' ? theme.success : theme.danger;
        return (
          <View key={c.label} style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <ThemedText style={[styles.label, { color: theme.textSecondary }]}>{c.label}</ThemedText>
            <ThemedText style={[styles.value, { color: theme.text }]} numberOfLines={1}>{c.format(c.now)}</ThemedText>
            <View style={styles.change}>
              {change && change.direction !== 'same' ? (
                <AdminIcon name={change.direction === 'up' ? 'chevronUp' : 'chevronDown'} color={color} size={15} />
              ) : null}
              <ThemedText style={[styles.changeText, { color: theme.text }]} numberOfLines={1}>
                {!change ? 'Belum ada pembanding' : change.direction === 'same' ? 'Sama' : `${change.direction === 'up' ? 'Naik' : 'Turun'} ${count(change.percent)}%`}
                {change ? <ThemedText style={[styles.small, { color: theme.textSecondary }]}> dari {c.format(c.before)}</ThemedText> : null}
              </ThemedText>
            </View>
            <ThemedText style={[styles.small, { color: theme.textSecondary }]} numberOfLines={1}>{c.note}</ThemedText>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  card: { flexGrow: 1, flexBasis: 190, borderWidth: 1, borderRadius: 12, padding: 16, gap: 4 },
  label: { fontSize: 13 },
  value: { fontSize: 24, lineHeight: 32, fontWeight: '700' },
  change: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 20 },
  changeText: { fontSize: 13, fontWeight: '600', flexShrink: 1 },
  small: { fontSize: 12, fontWeight: '400' },
});
