import { useRouter } from 'expo-router';
import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StaffIcon } from '@/components/staff/StaffIcons';
import { ThemedText } from '@/components/themed-text';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { Brand } from '@/constants/theme';
import { useThemeContext } from '@/context/ThemeContext';
import { isOutletSeller } from '@/features/auth/roles';
import { formatLongDate, formatRupiah } from '@/features/order/orderStatus';
import { useTheme } from '@/hooks/use-theme';
import { useAuthStore } from '@/store/useAuthStore';

interface DriverHeaderProps {
  /** yyyy-MM-dd */
  date: string;
  done: number;
  total: number;
  /** Uang COD yang sudah diterima driver hari itu. */
  cashReceived: number;
}

/** Kepala layar driver: judul, profil, dan kartu progres kiriman hari itu. */
export const DriverHeader: React.FC<DriverHeaderProps> = ({ date, done, total, cashReceived }) => {
  const theme = useTheme();
  const { isDark } = useThemeContext();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);

  return (
    <View style={[styles.header, { backgroundColor: isDark ? '#141416' : Brand.orange, paddingTop: Math.max(insets.top + 8, 16) }]}>
      <View style={styles.titleRow}>
        <StaffIcon name="delivery" color="#FFFFFF" size={34} />
        <ThemedText style={styles.title} accessibilityRole="header" numberOfLines={1}>Delivery Luanna</ThemedText>
        {isOutletSeller(user?.roles) ? (
          <Pressable
            onPress={() => router.replace('/outlet')}
            style={({ pressed }) => [styles.round, styles.outletBtn, clickable, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Pindah ke layar outlet"
          >
            <StaffIcon name="store" color="#FFFFFF" />
          </Pressable>
        ) : null}
        <Pressable
          onPress={() => router.push('/profile')}
          style={({ pressed }) => [styles.round, styles.avatarBtn, clickable, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Buka profil"
        >
          <UserAvatar user={user} size={42} />
        </Pressable>
      </View>

      <View style={[styles.card, { backgroundColor: isDark ? '#232326' : theme.card }]}>
        <ThemedText style={[styles.date, { color: theme.text }]}>{formatLongDate(date)}</ThemedText>
        <DeliveryProgress done={done} total={total} />
        <View style={styles.footRow}>
          <ThemedText style={[styles.foot, { color: theme.textSecondary }]}>{done} dari {total} terkirim</ThemedText>
          {cashReceived > 0 ? (
            <ThemedText style={[styles.foot, { color: theme.textSecondary }]}>
              COD diterima <ThemedText style={[styles.foot, styles.bold, { color: theme.text }]}>{formatRupiah(cashReceived)}</ThemedText>
            </ThemedText>
          ) : null}
        </View>
      </View>
    </View>
  );
};

/** Batang progres dengan persen di ujungnya. */
const DeliveryProgress: React.FC<{ done: number; total: number }> = ({ done, total }) => {
  const theme = useTheme();
  const { isDark } = useThemeContext();
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  const at = `${percent}%` as const;
  return (
    <View
      style={styles.progress}
      accessibilityRole="progressbar"
      accessibilityLabel="Kiriman terkirim"
      accessibilityValue={{ min: 0, max: 100, now: percent }}
    >
      <View style={[styles.track, { backgroundColor: isDark ? '#3F3F46' : theme.primaryLight }]} />
      {/* Rel lebih pendek selebar lingkaran, supaya lingkaran tidak keluar batang di 0% maupun 100% */}
      <View style={styles.rail}>
        <View style={[styles.fillBox, { width: at }]}>
          <View style={[styles.fill, { backgroundColor: theme.primary }]} />
        </View>
        <View style={[styles.knob, { left: at, backgroundColor: isDark ? '#232326' : theme.card, borderColor: theme.primary }]}>
          <ThemedText style={[styles.percent, { color: theme.text }]}>{percent}%</ThemedText>
        </View>
      </View>
    </View>
  );
};

const KNOB = 40;
const TRACK = 16;
const clickable = Platform.select({ web: { cursor: 'pointer' } as object, default: {} }) as object;

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingBottom: 20, gap: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, color: '#FFFFFF', fontSize: 22, lineHeight: 30, fontWeight: '700' },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  avatarBtn: { backgroundColor: '#FFFFFF' },
  outletBtn: { backgroundColor: '#FFFFFF33' },
  card: { borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, gap: 8 },
  date: { fontSize: 15, lineHeight: 21, fontWeight: '700' },
  progress: { height: KNOB, justifyContent: 'center' },
  track: { height: TRACK, borderRadius: TRACK / 2 },
  rail: { position: 'absolute', left: 0, right: KNOB, top: 0, bottom: 0 },
  fillBox: { position: 'absolute', left: 0, top: (KNOB - TRACK) / 2, height: TRACK },
  fill: { position: 'absolute', left: 0, right: -KNOB / 2, top: 0, bottom: 0, borderTopLeftRadius: TRACK / 2, borderBottomLeftRadius: TRACK / 2 },
  knob: { position: 'absolute', top: 0, width: KNOB, height: KNOB, borderRadius: KNOB / 2, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  percent: { fontSize: 11, lineHeight: 15, fontWeight: '700' },
  footRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 },
  foot: { fontSize: 13, lineHeight: 19 },
  bold: { fontWeight: '700' },
  pressed: { opacity: 0.7 },
});
