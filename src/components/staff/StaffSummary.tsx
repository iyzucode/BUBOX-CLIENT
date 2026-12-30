import React from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { formatRupiah } from '@/features/order/orderStatus';
import { useTheme } from '@/hooks/use-theme';
import type { DailyOrderDay } from '@/types/order';

interface StaffSummaryProps {
  counts: { label: string; value: number }[];
  /** Hitungan uang COD diambil dari pesanan ini. */
  days: DailyOrderDay[];
}

/** Ringkasan hari itu: jumlah per tahap dan uang COD yang sudah / belum diterima. */
export const StaffSummary: React.FC<StaffSummaryProps> = ({ counts, days }) => {
  const theme = useTheme();
  const received = days.reduce((sum, d) => sum + (d.cashReceived ?? 0), 0);
  const due = days.reduce((sum, d) => sum + (d.cashDue ?? 0), 0);

  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={styles.row}>
        {counts.map((c, i) => (
          <View key={c.label} style={[styles.count, i > 0 && { borderLeftWidth: 1, borderLeftColor: theme.border }]}>
            <ThemedText style={[styles.value, { color: theme.text }]}>{c.value}</ThemedText>
            <ThemedText style={[styles.label, { color: theme.textSecondary }]}>{c.label}</ThemedText>
          </View>
        ))}
      </View>
      {received + due > 0 ? (
        <View style={[styles.cash, { borderTopColor: theme.border }]}>
          <CashLine label="Uang COD diterima" amount={received} />
          <CashLine label="COD belum dibayar" amount={due} />
        </View>
      ) : null}
    </View>
  );
};

const CashLine: React.FC<{ label: string; amount: number }> = ({ label, amount }) => {
  const theme = useTheme();
  return (
    <View style={styles.cashLine}>
      <ThemedText style={[styles.cashLabel, { color: theme.textSecondary }]}>{label}</ThemedText>
      <ThemedText style={[styles.cashValue, { color: theme.text }]}>{formatRupiah(amount)}</ThemedText>
    </View>
  );
};

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, paddingVertical: 14, gap: 12 },
  row: { flexDirection: 'row' },
  count: { flex: 1, alignItems: 'center', paddingHorizontal: 6 },
  value: { fontSize: 24, lineHeight: 30, fontWeight: '800' },
  label: { fontSize: 12, lineHeight: 17, textAlign: 'center' },
  cash: { borderTopWidth: 1, paddingTop: 12, paddingHorizontal: 16, gap: 4 },
  cashLine: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  cashLabel: { fontSize: 13, lineHeight: 19 },
  cashValue: { fontSize: 14, lineHeight: 20, fontWeight: '700' },
});
