import React from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';

import { StatusBadge } from '@/components/order/StatusBadge';
import { StaffCash } from '@/components/staff/StaffCash';
import { StaffContact } from '@/components/staff/StaffContact';
import { StaffIcon } from '@/components/staff/StaffIcons';
import { ThemedText } from '@/components/themed-text';
import { useThemeContext } from '@/context/ThemeContext';
import { formatTime, shortOrderNumber } from '@/features/order/adminBoardUtils';
import { formatRupiah, toneColors } from '@/features/order/orderStatus';
import { useTheme } from '@/hooks/use-theme';
import type { DailyOrderDay } from '@/types/order';

interface StaffOrderCardProps {
  day: DailyOrderDay;
  /** Tombol langkah berikutnya; tanpa ini kartu hanya informasi. */
  action?: { label: string; onPress: () => void };
  busy: boolean;
  /** Ada langkah lain yang sedang disimpan: tombol dikunci supaya tidak terkirim dua kali. */
  disabled: boolean;
  /** Keterangan pengganti tombol, mis. "Menunggu dapur selesai". */
  hint?: string;
  /** Nama outlet, hanya bila petugas menjaga lebih dari satu. */
  outletName?: string;
}

/** Satu pesanan di layar outlet: siapa, isinya, uang yang ditagih, dan satu tombol langkah berikutnya. */
export const StaffOrderCard: React.FC<StaffOrderCardProps> = ({ day, action, busy, disabled, hint, outletName }) => {
  const theme = useTheme();
  const muted = { color: theme.textSecondary };
  const strong = { color: theme.text };
  const portions = day.items.reduce((sum, i) => sum + i.qty, 0);

  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={styles.top}>
        <View style={styles.flex}>
          <ThemedText style={[styles.name, strong]}>{day.customerName}</ThemedText>
          <ThemedText style={[styles.small, muted]}>
            {shortOrderNumber(day.orderNumber)} · {portions} porsi{outletName ? ` · ${outletName}` : ''}
          </ThemedText>
        </View>
        <StatusBadge kind="day" status={day.statusCode} size="sm" showIcon={false} />
      </View>

      <View style={[styles.items, { borderColor: theme.border }]}>
        {day.items.map((i) => (
          <View key={i.id ?? i.menuId} style={styles.itemRow}>
            <ThemedText style={[styles.body, styles.qty, strong]}>{i.qty}×</ThemedText>
            <ThemedText style={[styles.body, styles.flex, strong]}>{i.menuName}</ThemedText>
          </View>
        ))}
        {day.notes ? <ThemedText style={[styles.small, muted]}>Catatan: {day.notes}</ThemedText> : null}
      </View>

      <StaffCash day={day} />

      {day.customerPhone ? <StaffContact phone={day.customerPhone} /> : null}

      {action ? (
        <Pressable
          onPress={action.onPress}
          disabled={disabled}
          style={({ pressed }) => [styles.action, clickable, { backgroundColor: theme.primary, opacity: disabled && !busy ? 0.5 : pressed ? 0.85 : 1 }]}
          accessibilityRole="button"
          accessibilityLabel={`${action.label} ${shortOrderNumber(day.orderNumber)}`}
        >
          {busy ? <ActivityIndicator color={theme.onPrimary} /> : <ThemedText style={[styles.actionText, { color: theme.onPrimary }]}>{action.label}</ThemedText>}
        </Pressable>
      ) : hint ? (
        <ThemedText style={[styles.small, styles.center, muted]}>{hint}</ThemedText>
      ) : null}
    </View>
  );
};

/** Pesanan yang sudah selesai: satu baris saja supaya yang masih berjalan tetap mudah dicari. */
export const StaffDoneRow: React.FC<{ day: DailyOrderDay }> = ({ day }) => {
  const theme = useTheme();
  const { isDark } = useThemeContext();
  return (
    <View style={[styles.done, { borderBottomColor: theme.border }]}>
      <StaffIcon name="check" color={toneColors('success', isDark).text} size={18} />
      <View style={styles.flex}>
        <ThemedText style={[styles.body, styles.bold, { color: theme.text }]} numberOfLines={1}>
          {day.customerName}
        </ThemedText>
        <ThemedText style={[styles.small, { color: theme.textSecondary }]}>
          {shortOrderNumber(day.orderNumber)} · pukul {formatTime(day.statusChangedAt)}
        </ThemedText>
      </View>
      {day.cashReceived != null ? (
        <ThemedText style={[styles.small, styles.bold, { color: theme.text }]}>{formatRupiah(day.cashReceived)}</ThemedText>
      ) : null}
    </View>
  );
};

interface StaffSectionProps {
  title: string;
  count: number;
  /** Tombol untuk semua pesanan di bagian ini (hanya tampil bila lebih dari satu). */
  bulk?: { label: string; onPress: () => void; busy: boolean; disabled: boolean };
  children: React.ReactNode;
}

export const StaffSection: React.FC<StaffSectionProps> = ({ title, count, bulk, children }) => {
  const theme = useTheme();
  if (count === 0) return null;
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <ThemedText style={[styles.sectionTitle, styles.flex, { color: theme.text }]} accessibilityRole="header">
          {title} ({count})
        </ThemedText>
        {bulk && count > 1 ? (
          <Pressable
            onPress={bulk.onPress}
            disabled={bulk.disabled}
            style={({ pressed }) => [styles.bulk, clickable, { borderColor: theme.primary, opacity: bulk.disabled || pressed ? 0.6 : 1 }]}
            accessibilityRole="button"
          >
            {bulk.busy ? <ActivityIndicator size="small" color={theme.primary} /> : <ThemedText style={[styles.bulkText, { color: theme.primary }]}>{bulk.label}</ThemedText>}
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
};

/** Pembungkus daftar baris selesai. */
export const StaffDoneList: React.FC<{ days: DailyOrderDay[] }> = ({ days }) => {
  const theme = useTheme();
  return (
    <View style={[styles.doneCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
      {days.map((d) => (
        <StaffDoneRow key={d.orderDayId} day={d} />
      ))}
    </View>
  );
};

const clickable = Platform.select({ web: { cursor: 'pointer' } as object, default: {} }) as object;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  center: { textAlign: 'center' },
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 12 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  name: { fontSize: 17, lineHeight: 23, fontWeight: '700' },
  body: { fontSize: 14, lineHeight: 20 },
  small: { fontSize: 13, lineHeight: 18 },
  items: { borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: 10, gap: 4 },
  itemRow: { flexDirection: 'row', gap: 8 },
  qty: { minWidth: 26, fontWeight: '700' },
  action: { minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  actionText: { fontSize: 16, lineHeight: 22, fontWeight: '700' },
  section: { gap: 10, marginTop: 4 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  sectionTitle: { fontSize: 15, lineHeight: 21, fontWeight: '700' },
  bulk: { minHeight: 44, minWidth: 110, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  bulkText: { fontSize: 14, lineHeight: 20, fontWeight: '700' },
  doneCard: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 14 },
  done: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
});
