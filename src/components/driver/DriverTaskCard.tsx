import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { StaffIcon } from '@/components/staff/StaffIcons';
import { ThemedText } from '@/components/themed-text';
import { useThemeContext } from '@/context/ThemeContext';
import { formatTime } from '@/features/order/adminBoardUtils';
import { formatRupiah, toneColors } from '@/features/order/orderStatus';
import { useTheme } from '@/hooks/use-theme';
import type { DailyOrderDay } from '@/types/order';

/** Satu kiriman di daftar driver: siapa, ke mana, dan uang yang ditagih. Sisanya di halaman detail. */
export const DriverTaskCard: React.FC<{ day: DailyOrderDay; onPress: () => void }> = ({ day, onPress }) => {
  const theme = useTheme();
  const { isDark } = useThemeContext();
  const { address } = day;
  const portions = day.items.reduce((sum, i) => sum + i.qty, 0);
  const muted = { color: theme.textSecondary };

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, clickable, { backgroundColor: theme.card, borderColor: theme.border, opacity: pressed ? 0.8 : 1 }]}
      accessibilityRole="button"
      accessibilityHint="Buka detail kiriman"
    >
      <View style={styles.main}>
        <ThemedText style={[styles.name, { color: theme.text }]} numberOfLines={1}>{address?.recipientName ?? day.customerName}</ThemedText>
        {address ? (
          <>
            <ThemedText style={[styles.address, { color: theme.text }]} numberOfLines={1}>{address.fullAddress}</ThemedText>
            <ThemedText style={[styles.small, muted]} numberOfLines={1}>{address.subdistrict}, {address.city}</ThemedText>
          </>
        ) : null}
        <View style={styles.meta}>
          <ThemedText style={[styles.small, muted]}>{portions} porsi</ThemedText>
          {day.cashDue != null ? (
            <Tag tone="warning" text={`COD ${formatRupiah(day.cashDue)}`} isDark={isDark} />
          ) : day.statusCode === 'DELIVERED' ? (
            <Tag tone="success" text={`Terkirim ${formatTime(day.statusChangedAt)}`} isDark={isDark} />
          ) : (
            <Tag tone="success" text="Lunas" isDark={isDark} />
          )}
        </View>
      </View>
      <StaffIcon name="next" color={theme.textSecondary} />
    </Pressable>
  );
};

const Tag: React.FC<{ tone: 'warning' | 'success'; text: string; isDark: boolean }> = ({ tone, text, isDark }) => {
  const colors = toneColors(tone, isDark);
  return (
    <View style={[styles.tag, { backgroundColor: colors.bg }]}>
      <ThemedText style={[styles.tagText, { color: colors.text }]}>{text}</ThemedText>
    </View>
  );
};

const clickable = Platform.select({ web: { cursor: 'pointer' } as object, default: {} }) as object;

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 16, padding: 14 },
  main: { flex: 1, minWidth: 0 },
  name: { fontSize: 16, lineHeight: 23, fontWeight: '700' },
  address: { fontSize: 14, lineHeight: 20 },
  small: { fontSize: 13, lineHeight: 18 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  tag: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  tagText: { fontSize: 12, lineHeight: 17, fontWeight: '700' },
});
