import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ReportCard } from '@/components/admin-report/ReportCard';
import { ReportToggle } from '@/components/admin-report/ReportToggle';
import { ThemedText } from '@/components/themed-text';
import { formatCompactRupiah, formatSignedRupiah, niceTicks, toTrendPoints } from '@/features/report/salesReportUtils';
import { useTheme } from '@/hooks/use-theme';
import type { SalesDaily } from '@/types/salesReport';

const PLOT_HEIGHT = 220;
const AXIS_WIDTH = 64;
const LABEL_WIDTH = 56;
const TOOLTIP_WIDTH = 190;
const MAX_BAR = 24;

/** Penjualan bersih per hari (per 7 hari untuk periode panjang): kolom dengan tooltip, atau tabel. */
export const SalesTrendChart: React.FC<{ daily: SalesDaily[] }> = ({ daily }) => {
  const theme = useTheme();
  const [mode, setMode] = useState<'chart' | 'table'>('chart');
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<string | null>(null);
  const { points, weekly } = toTrendPoints(daily);

  const showProfit = points.some((p) => p.grossProfit !== null);
  const values = points.map((p) => p.netSales);
  const ticks = niceTicks(Math.min(...values), Math.max(...values));
  const bottom = ticks[0];
  const range = ticks[ticks.length - 1] - bottom || 1;
  const empty = values.every((v) => v === 0);
  const y = (value: number) => PLOT_HEIGHT - ((value - bottom) / range) * PLOT_HEIGHT;

  const slot = points.length > 0 ? width / points.length : 0;
  const bar = Math.max(2, Math.min(MAX_BAR, slot - Math.max(2, slot * 0.35)));
  // Label sumbu X secukupnya agar tidak bertabrakan
  const labelEvery = Math.max(1, Math.ceil(LABEL_WIDTH / Math.max(slot, 1)));
  const activeIndex = points.findIndex((p) => p.key === active);
  const activePoint = activeIndex >= 0 ? points[activeIndex] : null;
  // Tooltip di samping kolom agar kolomnya tidak tertutup; pindah ke kiri bila kanan tidak muat
  const activeCenter = (activeIndex + 0.5) * slot;
  const tooltipGap = bar / 2 + 8;
  const tooltipLeft =
    activeCenter + tooltipGap + TOOLTIP_WIDTH <= width ? activeCenter + tooltipGap : activeCenter - tooltipGap - TOOLTIP_WIDTH;

  return (
    <ReportCard
      title={`Penjualan bersih per ${weekly ? '7 hari' : 'hari'}`}
      subtitle="Menurut tanggal bayar; refund mengurangi tanggal refund dilakukan."
      right={
        <ReportToggle
          label="Tampilan tren"
          value={mode}
          onChange={setMode}
          options={[{ id: 'chart', label: 'Grafik' }, { id: 'table', label: 'Tabel' }]}
        />
      }
    >
      {mode === 'chart' ? (
        <View style={styles.chart}>
          <View style={styles.axis}>
            {ticks.map((t) => (
              <ThemedText key={t} style={[styles.axisText, styles.yLabel, { top: y(t) - 8, color: theme.textSecondary }]}>
                {formatCompactRupiah(t)}
              </ThemedText>
            ))}
          </View>
          <View style={styles.plot} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
            {ticks.map((t) => (
              <View key={t} style={[styles.grid, { top: y(t), backgroundColor: t === 0 ? theme.textSecondary : theme.border, opacity: t === 0 ? 0.5 : 1 }]} />
            ))}
            {points.map((p, i) => {
              const top = Math.min(y(p.netSales), y(0));
              const height = Math.abs(y(p.netSales) - y(0));
              const negative = p.netSales < 0;
              return (
                <Pressable
                  key={p.key}
                  onHoverIn={() => setActive(p.key)}
                  onHoverOut={() => setActive((k) => (k === p.key ? null : k))}
                  onFocus={() => setActive(p.key)}
                  onBlur={() => setActive((k) => (k === p.key ? null : k))}
                  accessibilityLabel={`${p.title}: ${formatSignedRupiah(p.netSales)}, ${p.orders} pesanan, ${p.portions} porsi`}
                  style={[styles.slot, { left: i * slot, width: slot }]}
                >
                  {height > 0 ? (
                    <View
                      style={[
                        negative ? styles.barDown : styles.barUp,
                        {
                          position: 'absolute',
                          top,
                          left: (slot - bar) / 2,
                          width: bar,
                          height: Math.max(2, height),
                          backgroundColor: theme.primary,
                          opacity: activePoint && active !== p.key ? 0.45 : 1,
                        },
                      ]}
                    />
                  ) : null}
                </Pressable>
              );
            })}
            {points.map((p, i) =>
              i % labelEvery === 0 ? (
                <ThemedText
                  key={p.key}
                  numberOfLines={1}
                  style={[
                    styles.axisText,
                    styles.xLabel,
                    { left: Math.max(0, Math.min(width - LABEL_WIDTH, (i + 0.5) * slot - LABEL_WIDTH / 2)), color: theme.textSecondary },
                  ]}
                >
                  {p.axisLabel}
                </ThemedText>
              ) : null
            )}
            {empty ? (
              <ThemedText style={[styles.empty, { color: theme.textSecondary }]}>Belum ada penjualan di periode ini.</ThemedText>
            ) : null}
            {activePoint ? (
              <View
                style={[
                  styles.tooltip,
                  {
                    left: tooltipLeft,
                    backgroundColor: theme.card,
                    borderColor: theme.border,
                  },
                ]}
              >
                <ThemedText style={[styles.small, { color: theme.textSecondary }]}>{activePoint.title}</ThemedText>
                <ThemedText style={[styles.tooltipValue, { color: theme.text }]}>{formatSignedRupiah(activePoint.netSales)}</ThemedText>
                {activePoint.grossProfit !== null ? (
                  <ThemedText style={[styles.small, { color: theme.textSecondary }]}>Laba kotor {formatSignedRupiah(activePoint.grossProfit)}</ThemedText>
                ) : null}
                <ThemedText style={[styles.small, { color: theme.textSecondary }]}>{activePoint.orders} pesanan lunas</ThemedText>
                <ThemedText style={[styles.small, { color: theme.textSecondary }]}>{activePoint.portions} porsi dikirim</ThemedText>
              </View>
            ) : null}
          </View>
        </View>
      ) : (
        <View>
          <View style={[styles.tableRow, { borderBottomColor: theme.border }]}>
            {['Tanggal', 'Penjualan bersih', ...(showProfit ? ['Laba kotor'] : []), 'Pesanan lunas', 'Porsi dikirim'].map((h, i) => (
              <ThemedText key={h} style={[styles.cell, styles.head, i > 0 && styles.number, { color: theme.textSecondary }]}>{h}</ThemedText>
            ))}
          </View>
          {points.map((p) => (
            <View key={p.key} style={[styles.tableRow, { borderBottomColor: theme.border }]}>
              <ThemedText style={[styles.cell, { color: theme.text }]}>{p.title}</ThemedText>
              <ThemedText style={[styles.cell, styles.number, { color: theme.text }]}>{formatSignedRupiah(p.netSales)}</ThemedText>
              {p.grossProfit !== null ? (
                <ThemedText style={[styles.cell, styles.number, { color: theme.text }]}>{formatSignedRupiah(p.grossProfit)}</ThemedText>
              ) : null}
              <ThemedText style={[styles.cell, styles.number, { color: theme.text }]}>{p.orders}</ThemedText>
              <ThemedText style={[styles.cell, styles.number, { color: theme.text }]}>{p.portions}</ThemedText>
            </View>
          ))}
        </View>
      )}
    </ReportCard>
  );
};

const styles = StyleSheet.create({
  // Ruang atas untuk separuh label sumbu tertinggi, bawah untuk label tanggal
  chart: { flexDirection: 'row', paddingTop: 10, paddingBottom: 26 },
  axis: { width: AXIS_WIDTH, height: PLOT_HEIGHT },
  axisText: { fontSize: 12, lineHeight: 16 },
  yLabel: { position: 'absolute', right: 10, textAlign: 'right', fontVariant: ['tabular-nums'] },
  plot: { flex: 1, height: PLOT_HEIGHT },
  grid: { position: 'absolute', left: 0, right: 0, height: 1 },
  slot: { position: 'absolute', top: 0, height: PLOT_HEIGHT },
  barUp: { borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  barDown: { borderBottomLeftRadius: 4, borderBottomRightRadius: 4 },
  xLabel: { position: 'absolute', top: PLOT_HEIGHT + 8, width: LABEL_WIDTH, textAlign: 'center' },
  tooltip: {
    position: 'absolute', top: 0, width: TOOLTIP_WIDTH, borderWidth: 1, borderRadius: 10, padding: 10, gap: 2, pointerEvents: 'none',
    boxShadow: '0 4px 16px rgba(0, 0, 0, 0.12)',
  },
  tooltipValue: { fontSize: 16, fontWeight: '700' },
  empty: { position: 'absolute', top: PLOT_HEIGHT / 2 - 10, left: 0, right: 0, textAlign: 'center', fontSize: 13, pointerEvents: 'none' },
  small: { fontSize: 12 },
  tableRow: { flexDirection: 'row', borderBottomWidth: 1, paddingVertical: 8, gap: 12 },
  cell: { flex: 1, fontSize: 13 },
  head: { fontWeight: '600' },
  number: { textAlign: 'right', fontVariant: ['tabular-nums'] },
});
