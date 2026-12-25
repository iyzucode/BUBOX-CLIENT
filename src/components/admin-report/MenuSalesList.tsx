import React, { useState } from 'react';
import { Platform, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { ReportCard } from '@/components/admin-report/ReportCard';
import { ReportToggle } from '@/components/admin-report/ReportToggle';
import { ThemedText } from '@/components/themed-text';
import { formatRupiah } from '@/features/order/orderStatus';
import { formatMargin, formatSignedRupiah } from '@/features/report/salesReportUtils';
import { useTheme } from '@/hooks/use-theme';
import type { SalesMenu } from '@/types/salesReport';

const COLLAPSED_ROWS = 8;

/** Porsi per menu: terlaris (yang terjual) atau kurang laku (menu aktif, termasuk yang belum terjual). */
export const MenuSalesList: React.FC<{ menus: SalesMenu[]; showProfit: boolean; style?: StyleProp<ViewStyle> }> = ({ menus, showProfit, style }) => {
  const theme = useTheme();
  const [mode, setMode] = useState<'top' | 'low'>('top');
  const [expanded, setExpanded] = useState(false);

  const max = Math.max(1, ...menus.map((m) => m.portions));
  // Dari server sudah terurut terbanyak dulu
  const list = mode === 'top' ? menus.filter((m) => m.portions > 0) : menus.filter((m) => m.isActive).reverse();
  const shown = expanded ? list : list.slice(0, COLLAPSED_ROWS);

  return (
    <ReportCard
      style={style}
      title={mode === 'top' ? 'Menu terlaris' : 'Menu kurang laku'}
      subtitle={`${mode === 'top' ? 'Menurut tanggal kirim, tanpa hari yang dibatalkan.' : 'Menu yang masih aktif, dari porsi paling sedikit.'}${showProfit ? ' Laba dihitung sebelum voucher.' : ''}`}
      right={
        <ReportToggle
          label="Urutan menu"
          value={mode}
          onChange={setMode}
          options={[{ id: 'top', label: 'Terlaris' }, { id: 'low', label: 'Kurang laku' }]}
        />
      }
    >
      {list.length === 0 ? (
        <ThemedText style={[styles.empty, { color: theme.textSecondary }]}>
          {mode === 'top' ? 'Belum ada porsi yang dikirim di periode ini.' : 'Belum ada menu aktif.'}
        </ThemedText>
      ) : (
        <View style={styles.list}>
          {shown.map((m) => (
            <View key={m.menuId} style={styles.row}>
              <View style={styles.name}>
                <ThemedText style={[styles.menu, { color: theme.text }]} numberOfLines={1}>{m.menuName}</ThemedText>
                <ThemedText style={[styles.small, { color: theme.textSecondary }]} numberOfLines={1}>
                  {m.categoryName}{m.isActive ? '' : ' · tidak aktif'}
                </ThemedText>
              </View>
              <View style={styles.track}>
                {m.portions > 0 ? (
                  <View style={[styles.bar, { width: `${(m.portions / max) * 100}%`, backgroundColor: theme.primary }]} />
                ) : null}
              </View>
              <ThemedText style={[styles.portions, { color: theme.text }]}>{m.portions.toLocaleString('id-ID')} porsi</ThemedText>
              <ThemedText style={[styles.sales, { color: theme.textSecondary }]}>{formatRupiah(m.sales)}</ThemedText>
              {showProfit ? (
                <View style={styles.profit}>
                  {m.grossProfit !== null ? (
                    <>
                      <ThemedText style={[styles.profitValue, { color: m.grossProfit < 0 ? theme.danger : theme.text }]}>{formatSignedRupiah(m.grossProfit)}</ThemedText>
                      <ThemedText style={[styles.small, { color: theme.textSecondary }]}>laba {formatMargin(m.grossProfit, m.sales)}</ThemedText>
                    </>
                  ) : (
                    <ThemedText style={[styles.small, { color: theme.textSecondary }]}>{m.portions > 0 ? 'HPP belum diisi' : '–'}</ThemedText>
                  )}
                </View>
              ) : null}
            </View>
          ))}
        </View>
      )}
      {list.length > COLLAPSED_ROWS ? (
        <Pressable onPress={() => setExpanded((v) => !v)} style={[styles.more, clickable]} accessibilityRole="button" accessibilityState={{ expanded }}>
          <ThemedText style={[styles.moreText, { color: theme.primary }]}>
            {expanded ? 'Tampilkan lebih sedikit' : `Lihat semua ${list.length} menu`}
          </ThemedText>
        </Pressable>
      ) : null}
    </ReportCard>
  );
};

const clickable = Platform.select({ web: { cursor: 'pointer' as const } }) ?? {};

const styles = StyleSheet.create({
  empty: { fontSize: 13, paddingVertical: 24, textAlign: 'center' },
  list: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { width: 230 },
  menu: { fontSize: 14, fontWeight: '600' },
  small: { fontSize: 12 },
  track: { flex: 1, height: 14 },
  bar: { height: 14, minWidth: 3, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  portions: { width: 76, fontSize: 13, fontWeight: '600', textAlign: 'right', fontVariant: ['tabular-nums'] },
  sales: { width: 104, fontSize: 13, textAlign: 'right', fontVariant: ['tabular-nums'] },
  profit: { width: 104, alignItems: 'flex-end' },
  profitValue: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  more: { alignSelf: 'center', paddingVertical: 6, paddingHorizontal: 12 },
  moreText: { fontSize: 13, fontWeight: '700' },
});
