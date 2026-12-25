import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { ReportCard } from '@/components/admin-report/ReportCard';
import { ThemedText } from '@/components/themed-text';
import { formatRupiah } from '@/features/order/orderStatus';
import { formatSignedRupiah } from '@/features/report/salesReportUtils';
import { useTheme } from '@/hooks/use-theme';
import type { SalesReport } from '@/types/salesReport';

/** Dari harga menu sampai total diterima, beserta catatan refund tertunda & perkiraan. */
export const MoneyBreakdown: React.FC<{ report: SalesReport; style?: StyleProp<ViewStyle> }> = ({ report, style }) => {
  const theme = useTheme();
  const c = report.current;
  const rows: { label: string; value: number; total?: boolean }[] = [
    { label: 'Harga menu', value: c.menuSales },
    { label: 'Potongan voucher', value: -c.discount },
    { label: 'Refund', value: -c.refund },
    { label: 'Penjualan bersih', value: c.netSales, total: true },
    { label: 'Ongkir', value: c.deliveryFee },
    { label: 'Biaya layanan', value: c.serviceFee },
    { label: 'Pajak', value: c.tax },
    { label: 'Total diterima', value: c.totalReceived, total: true },
  ];
  const notes = [
    report.pendingRefundDays > 0
      ? `${report.pendingRefundDays} hari kirim masih menunggu refund, perkiraan ${formatRupiah(report.pendingRefundAmount)} (semua periode). Penjualan baru berkurang setelah refund ditandai.`
      : null,
    report.estimatedRefunds > 0
      ? `${report.estimatedRefunds} refund lama tidak punya catatan nominal, jadi memakai perkiraan.`
      : null,
  ].filter((n): n is string => !!n);

  return (
    <ReportCard style={style} title="Rincian uang masuk" subtitle="Menurut tanggal bayar dan tanggal refund.">
      <View>
        {rows.map((r) => (
          <View key={r.label} style={[styles.row, r.total && { borderTopWidth: 1, borderTopColor: theme.border }]}>
            <ThemedText style={[styles.text, r.total && styles.bold, { color: r.total ? theme.text : theme.textSecondary }]}>{r.label}</ThemedText>
            <ThemedText style={[styles.text, styles.number, r.total && styles.bold, { color: theme.text }]}>{formatSignedRupiah(r.value)}</ThemedText>
          </View>
        ))}
      </View>
      {notes.map((n) => (
        <ThemedText key={n} style={[styles.note, { color: theme.text, backgroundColor: theme.backgroundElement }]}>{n}</ThemedText>
      ))}
    </ReportCard>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 8 },
  text: { fontSize: 14 },
  number: { fontVariant: ['tabular-nums'] },
  bold: { fontWeight: '700' },
  note: { fontSize: 12, lineHeight: 18, borderRadius: 8, padding: 10 },
});
