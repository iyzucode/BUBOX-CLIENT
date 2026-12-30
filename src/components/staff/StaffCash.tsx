import React from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useThemeContext } from '@/context/ThemeContext';
import { formatRupiah, toneColors } from '@/features/order/orderStatus';
import type { DailyOrderDay } from '@/types/order';

/** Uang yang harus ditagih / sudah diterima petugas, atau keterangan sudah lunas. */
export const StaffCash: React.FC<{ day: DailyOrderDay }> = ({ day }) => {
  const { isDark } = useThemeContext();
  const due = day.cashDue != null;
  const colors = toneColors(due ? 'warning' : 'success', isDark);
  const amount = day.cashDue ?? day.cashReceived;

  if (amount == null) {
    return <ThemedText style={[styles.label, { color: colors.text }]}>Sudah lunas, tidak perlu menagih</ThemedText>;
  }
  return (
    <View style={[styles.box, { backgroundColor: colors.bg }]}>
      <ThemedText style={[styles.label, { color: colors.text }]}>{due ? 'Tagih tunai (COD)' : 'Tunai diterima'}</ThemedText>
      <ThemedText style={[styles.amount, { color: colors.text }]}>{formatRupiah(amount)}</ThemedText>
    </View>
  );
};

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  label: { fontSize: 13, lineHeight: 18 },
  amount: { fontSize: 18, lineHeight: 24, fontWeight: '800' },
});
