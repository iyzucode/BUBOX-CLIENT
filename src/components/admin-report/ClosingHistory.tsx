import { useRouter } from 'expo-router';
import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { ReportCard } from '@/components/admin-report/ReportCard';
import { ThemedText } from '@/components/themed-text';
import { AdminIcon } from '@/components/ui/AdminIcon';
import { formatDateTime } from '@/features/order/orderStatus';
import { formatMargin, formatPeriod, formatSignedRupiah } from '@/features/report/salesReportUtils';
import { useTheme } from '@/hooks/use-theme';
import type { BookClosing } from '@/types/bookClosing';

/** Semua tutup buku, terbaru dulu. Yang dibatalkan tetap tampil, redup. */
export const ClosingHistory: React.FC<{ closings: BookClosing[] }> = ({ closings }) => {
  const theme = useTheme();
  const router = useRouter();
  const muted = { color: theme.textSecondary };
  const strong = { color: theme.text };

  return (
    <ReportCard title="Riwayat tutup buku" subtitle="Angka di sini adalah salinan saat buku ditutup.">
      {closings.length === 0 ? (
        <ThemedText style={[styles.empty, muted]}>Belum ada buku yang ditutup.</ThemedText>
      ) : (
        <View>
          <View style={styles.row}>
            <ThemedText style={[styles.period, styles.head, muted]}>Periode</ThemedText>
            <ThemedText style={[styles.num, styles.head, muted]}>Penjualan bersih</ThemedText>
            <ThemedText style={[styles.num, styles.head, muted]}>HPP</ThemedText>
            <ThemedText style={[styles.num, styles.head, muted]}>Laba kotor</ThemedText>
            <ThemedText style={[styles.margin, styles.head, muted]}>Margin</ThemedText>
            <ThemedText style={[styles.closed, styles.head, muted]}>Ditutup</ThemedText>
            <View style={styles.chevron} />
          </View>
          {closings.map((c) => {
            const { netSales, cost, grossProfit } = c.totals.result;
            return (
              <Pressable
                key={c.id}
                onPress={() => router.push({ pathname: '/admin/book-closing-detail', params: { id: c.id } })}
                style={[styles.row, clickable, { borderTopWidth: 1, borderTopColor: theme.border, opacity: c.reopenedAt ? 0.6 : 1 }]}
                accessibilityRole="link"
              >
                <View style={styles.period}>
                  <ThemedText style={[styles.text, styles.bold, strong]}>{formatPeriod(c.dateFrom, c.dateTo)}</ThemedText>
                  {c.reopenedAt ? <ThemedText style={[styles.small, { color: theme.danger }]}>Dibatalkan</ThemedText> : null}
                </View>
                <ThemedText style={[styles.num, styles.text, strong]}>{formatSignedRupiah(netSales)}</ThemedText>
                <ThemedText style={[styles.num, styles.text, strong]}>{formatSignedRupiah(cost ?? 0)}</ThemedText>
                <ThemedText style={[styles.num, styles.text, styles.bold, strong]}>{formatSignedRupiah(grossProfit ?? 0)}</ThemedText>
                <ThemedText style={[styles.margin, styles.text, strong]}>{formatMargin(grossProfit ?? 0, netSales)}</ThemedText>
                <View style={styles.closed}>
                  <ThemedText style={[styles.text, strong]} numberOfLines={1}>{c.closedByName}</ThemedText>
                  <ThemedText style={[styles.small, muted]}>{formatDateTime(c.closedAt)}</ThemedText>
                </View>
                <View style={styles.chevron}>
                  <AdminIcon name="chevronRight" color={theme.textSecondary} size={16} />
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </ReportCard>
  );
};

const clickable = Platform.select({ web: { cursor: 'pointer' as const } }) ?? {};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 10 },
  head: { fontSize: 13, fontWeight: '600' },
  text: { fontSize: 14, fontVariant: ['tabular-nums'] },
  bold: { fontWeight: '700' },
  small: { fontSize: 12 },
  period: { flex: 1, minWidth: 180 },
  num: { width: 130, textAlign: 'right' },
  margin: { width: 70, textAlign: 'right' },
  closed: { width: 170, paddingLeft: 16 },
  chevron: { width: 16 },
  empty: { fontSize: 14, paddingVertical: 16 },
});
