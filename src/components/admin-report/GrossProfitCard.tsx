import { useRouter } from 'expo-router';
import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { ReportCard } from '@/components/admin-report/ReportCard';
import { ThemedText } from '@/components/themed-text';
import { formatMargin, formatSignedRupiah } from '@/features/report/salesReportUtils';
import { useTheme } from '@/hooks/use-theme';
import type { SalesReport } from '@/types/salesReport';

/** Penjualan bersih − HPP = laba kotor. Tidak tampil bila server tidak mengirim laba (selain Owner & Super Admin). */
export const GrossProfitCard: React.FC<{ report: SalesReport }> = ({ report }) => {
  const theme = useTheme();
  const router = useRouter();
  const { netSales, cost, grossProfit } = report.current;
  if (cost === null || grossProfit === null) return null;

  const missing = report.portionsWithoutCost ?? 0;
  const rows = [
    { label: 'Penjualan bersih', value: formatSignedRupiah(netSales) },
    { label: 'HPP menu', value: formatSignedRupiah(-cost) },
    { label: 'Laba kotor', value: formatSignedRupiah(grossProfit), total: true },
    { label: 'Margin', value: formatMargin(grossProfit, netSales) },
  ];

  return (
    <ReportCard title="Laba kotor" subtitle="Menurut tanggal bayar. Belum dikurangi gaji, sewa, dan biaya antar.">
      <View>
        {rows.map((r) => (
          <View key={r.label} style={[styles.row, r.total && { borderTopWidth: 1, borderTopColor: theme.border }]}>
            <ThemedText style={[styles.text, r.total && styles.bold, { color: r.total ? theme.text : theme.textSecondary }]}>{r.label}</ThemedText>
            <ThemedText style={[styles.text, styles.number, r.total && styles.bold, { color: theme.text }]}>{r.value}</ThemedText>
          </View>
        ))}
      </View>
      {missing > 0 ? (
        <View style={[styles.note, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText style={[styles.noteText, { color: theme.text }]}>
            {missing.toLocaleString('id-ID')} porsi belum punya HPP, jadi laba terlihat lebih besar dari sebenarnya.
          </ThemedText>
          <Pressable onPress={() => router.push('/admin/menu-costs')} style={clickable} accessibilityRole="link">
            <ThemedText style={[styles.noteText, styles.bold, { color: theme.primary }]}>Isi HPP menu</ThemedText>
          </Pressable>
        </View>
      ) : null}
    </ReportCard>
  );
};

const clickable = Platform.select({ web: { cursor: 'pointer' as const } }) ?? {};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 8 },
  text: { fontSize: 14 },
  number: { fontVariant: ['tabular-nums'] },
  bold: { fontWeight: '700' },
  note: { borderRadius: 8, padding: 10, gap: 4 },
  noteText: { fontSize: 12, lineHeight: 18 },
});
