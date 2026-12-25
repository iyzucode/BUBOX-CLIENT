import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { RangeModal } from '@/components/admin-orders/BoardTopBar';
import { MenuButton } from '@/components/admin-orders/MenuButton';
import { ThemedText } from '@/components/themed-text';
import { AdminIcon } from '@/components/ui/AdminIcon';
import { addDaysKey, daysBetween } from '@/features/order/adminBoardUtils';
import { formatDateRange, formatShortDate } from '@/features/order/orderStatus';
import { periodPresets } from '@/features/report/salesReportUtils';
import { useTheme } from '@/hooks/use-theme';
import type { FulfillmentType } from '@/types/order';

const MAX_RANGE_DAYS = 366;

const FULFILLMENT_OPTIONS: { id: FulfillmentType | undefined; label: string }[] = [
  { id: undefined, label: 'Semua' },
  { id: 'DELIVERY', label: 'Pesan Antar' },
  { id: 'PICKUP', label: 'Ambil Sendiri' },
];

interface ReportFiltersProps {
  today: string;
  from: string;
  to: string;
  onRangeChange: (from: string, to: string) => void;
  fulfillment: FulfillmentType | undefined;
  onFulfillmentChange: (value: FulfillmentType | undefined) => void;
}

/** Periode laporan (pilihan cepat, rentang bebas, geser ‹ ›) dan cara terima. */
export const ReportFilters: React.FC<ReportFiltersProps> = ({ today, from, to, onRangeChange, fulfillment, onFulfillmentChange }) => {
  const theme = useTheme();
  const [rangeOpen, setRangeOpen] = useState(false);
  const presets = periodPresets(today);
  const length = daysBetween(from, to) + 1;
  const hint = presets.find((p) => p.from === from && p.to === to)?.label ?? `${length} hari`;
  const atToday = to >= today;

  const shift = (dir: 1 | -1) => {
    const nextTo = addDaysKey(to, dir * length);
    const end = nextTo > today ? today : nextTo;
    onRangeChange(addDaysKey(end, 1 - length), end);
  };

  return (
    <View style={styles.row}>
      <View style={[styles.segment, { backgroundColor: theme.backgroundElement }]} accessibilityRole="radiogroup" accessibilityLabel="Cara terima">
        {FULFILLMENT_OPTIONS.map((o) => {
          const selected = o.id === fulfillment;
          return (
            <Pressable
              key={o.label}
              onPress={() => onFulfillmentChange(o.id)}
              style={[styles.segmentBtn, clickable, selected && { backgroundColor: theme.card }]}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
            >
              <ThemedText style={[styles.segmentText, { color: selected ? theme.primary : theme.textSecondary }]}>{o.label}</ThemedText>
            </Pressable>
          );
        })}
      </View>

      <View style={[styles.periodBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <MenuButton
          style={styles.periodBtn}
          accessibilityLabel="Pilih periode"
          items={[
            ...presets.map((p) => ({
              key: p.key,
              label: p.label,
              selected: p.from === from && p.to === to,
              onPress: () => onRangeChange(p.from, p.to),
            })),
            { key: 'range', label: 'Pilih rentang…', onPress: () => setRangeOpen(true) },
          ]}
        >
          <AdminIcon name="calendar" color={theme.textSecondary} size={16} />
          <ThemedText style={[styles.periodText, { color: theme.text }]} numberOfLines={1}>
            {from === to ? formatShortDate(from) : formatDateRange(from, to)}
          </ThemedText>
          <ThemedText style={[styles.hint, { color: theme.textSecondary }]}>{hint}</ThemedText>
        </MenuButton>
        <Pressable onPress={() => shift(-1)} style={[styles.navBtn, clickable]} accessibilityRole="button" accessibilityLabel="Periode sebelumnya">
          <AdminIcon name="chevronLeft" color={theme.text} size={18} />
        </Pressable>
        <Pressable
          onPress={() => shift(1)}
          disabled={atToday}
          style={[styles.navBtn, atToday ? styles.disabled : clickable]}
          accessibilityRole="button"
          accessibilityLabel="Periode berikutnya"
        >
          <AdminIcon name="chevronRight" color={theme.text} size={18} />
        </Pressable>
      </View>

      <RangeModal
        visible={rangeOpen}
        from={from}
        to={to}
        maxDays={MAX_RANGE_DAYS}
        maxDate={today}
        onClose={() => setRangeOpen(false)}
        onApply={(f, t) => {
          onRangeChange(f, t);
          setRangeOpen(false);
        }}
      />
    </View>
  );
};

const clickable = Platform.select({ web: { cursor: 'pointer' as const } }) ?? {};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  segment: { flexDirection: 'row', borderRadius: 10, padding: 3 },
  segmentBtn: { paddingHorizontal: 14, height: 34, justifyContent: 'center', borderRadius: 8 },
  segmentText: { fontSize: 13, fontWeight: '600' },
  periodBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 10, height: 40, paddingHorizontal: 4 },
  periodBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingVertical: 8, minWidth: 260 },
  periodText: { fontSize: 14, fontWeight: '600' },
  hint: { fontSize: 13, marginLeft: 'auto', paddingLeft: 16 },
  navBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  disabled: { opacity: 0.35 },
});
