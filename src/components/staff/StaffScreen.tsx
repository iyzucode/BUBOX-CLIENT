import { useRouter } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StaffIcon } from '@/components/staff/StaffIcons';
import { ThemedText } from '@/components/themed-text';
import { NotFoundScreen } from '@/components/ui/NotFoundScreen';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { Brand } from '@/constants/theme';
import { useThemeContext } from '@/context/ThemeContext';
import { addDaysKey } from '@/features/order/adminBoardUtils';
import { toDateKey } from '@/features/order/dateUtils';
import { formatShortDate } from '@/features/order/orderStatus';
import { useHydrated } from '@/hooks/use-hydrated';
import { useTheme } from '@/hooks/use-theme';
import { useAuthStore } from '@/store/useAuthStore';

/** Penjaga layar petugas: tanpa peran yang sesuai tampil sebagai 404 (sama seperti area admin). */
export const StaffGate: React.FC<{ allow: (roles: string[] | undefined) => boolean; children: React.ReactNode }> = ({
  allow,
  children,
}) => {
  const theme = useTheme();
  const hydrated = useHydrated();
  const allowed = useAuthStore((s) => allow(s.user?.roles));

  // HTML statis belum tahu siapa penggunanya: kosong dulu
  if (!hydrated) return <View style={{ flex: 1, backgroundColor: theme.background }} />;
  return allowed ? children : <NotFoundScreen />;
};

interface StaffBodyProps {
  isLoading: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
  /** Pesan gagal memuat; daftar diganti pesan ini + tombol coba lagi. */
  error: string | null;
  children: React.ReactNode;
}

interface StaffScreenProps extends StaffBodyProps {
  title: string;
  subtitle: string;
  /** yyyy-MM-dd */
  date: string;
  /** null = kembali ke hari ini (ikut berganti saat lewat tengah malam). */
  onChangeDate: (date: string | null) => void;
  /** Pindah ke layar kerja lain bagi petugas dengan dua peran. */
  switchTo?: { label: string; href: '/driver' | '/outlet' };
}

/** Kerangka layar kerja petugas lapangan di HP: header, pilihan tanggal, muat ulang, dan isi. */
export const StaffScreen: React.FC<StaffScreenProps> = (p) => {
  const theme = useTheme();
  const { isDark } = useThemeContext();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const today = toDateKey(new Date());

  const changeDate = (next: string) => p.onChangeDate(next === today ? null : next);
  const relative = p.date === today ? 'Hari ini' : p.date === addDaysKey(today, 1) ? 'Besok' : p.date === addDaysKey(today, -1) ? 'Kemarin' : null;

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <View style={[styles.header, { backgroundColor: isDark ? '#141416' : Brand.navy, paddingTop: Math.max(insets.top + 8, 16) }]}>
        <View style={styles.headerRow}>
          <View style={styles.flex}>
            <ThemedText style={styles.title} accessibilityRole="header">{p.title}</ThemedText>
            <ThemedText style={styles.subtitle} numberOfLines={1}>{p.subtitle}</ThemedText>
          </View>
          {p.switchTo ? (
            <Pressable
              onPress={() => router.replace(p.switchTo!.href)}
              style={({ pressed }) => [styles.switchBtn, clickable, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <ThemedText style={styles.switchText}>{p.switchTo.label}</ThemedText>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => router.push('/profile')}
            style={({ pressed }) => [styles.avatarBtn, clickable, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Buka profil"
          >
            <UserAvatar user={user} size={40} />
          </Pressable>
        </View>

        <View style={styles.dateRow}>
          <HeaderButton icon="back" label="Hari sebelumnya" onPress={() => changeDate(addDaysKey(p.date, -1))} />
          <Pressable
            onPress={() => p.onChangeDate(null)}
            style={[styles.flex, styles.dateBtn, clickable]}
            accessibilityRole="button"
            accessibilityLabel={`${relative ?? ''} ${formatShortDate(p.date)}. Ketuk untuk kembali ke hari ini`}
          >
            <ThemedText style={styles.dateText}>{relative ? `${relative}, ${formatShortDate(p.date)}` : formatShortDate(p.date)}</ThemedText>
          </Pressable>
          <HeaderButton icon="next" label="Hari berikutnya" onPress={() => changeDate(addDaysKey(p.date, 1))} />
          <HeaderButton icon="refresh" label="Muat ulang" onPress={p.onRefresh} busy={p.isRefreshing} />
        </View>
      </View>

      <StaffBody isLoading={p.isLoading} isRefreshing={p.isRefreshing} onRefresh={p.onRefresh} error={p.error}>
        {p.children}
      </StaffBody>
    </View>
  );
};

/** Isi layar yang bisa digulir: memuat, gagal, atau daftarnya. */
export const StaffBody: React.FC<StaffBodyProps> = (p) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={p.isRefreshing} onRefresh={p.onRefresh} />}
    >
      {p.isLoading ? (
        <ActivityIndicator style={styles.loader} color={theme.primary} />
      ) : p.error ? (
        <View style={[styles.notice, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <ThemedText style={[styles.noticeText, { color: theme.text }]}>{p.error}</ThemedText>
          <Pressable onPress={p.onRefresh} style={[styles.retry, clickable, { borderColor: theme.primary }]} accessibilityRole="button">
            <ThemedText style={[styles.retryText, { color: theme.primary }]}>Coba lagi</ThemedText>
          </Pressable>
        </View>
      ) : (
        p.children
      )}
    </ScrollView>
  );
};

const HeaderButton: React.FC<{ icon: 'back' | 'next' | 'refresh'; label: string; onPress: () => void; busy?: boolean }> = ({ icon, label, onPress, busy }) => (
  <Pressable
    onPress={onPress}
    disabled={busy}
    style={({ pressed }) => [styles.headerBtn, clickable, pressed && styles.pressed]}
    accessibilityRole="button"
    accessibilityLabel={label}
  >
    {busy ? <ActivityIndicator size="small" color="#FFFFFF" /> : <StaffIcon name={icon} color="#FFFFFF" />}
  </Pressable>
);

/** Teks kosong di tengah daftar. */
export const StaffEmpty: React.FC<{ title: string; message: string }> = ({ title, message }) => {
  const theme = useTheme();
  return (
    <View style={styles.empty}>
      <ThemedText style={[styles.emptyTitle, { color: theme.text }]}>{title}</ThemedText>
      <ThemedText style={[styles.noticeText, { color: theme.textSecondary }]}>{message}</ThemedText>
    </View>
  );
};

const clickable = Platform.select({ web: { cursor: 'pointer' } as object, default: {} }) as object;

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  header: { paddingHorizontal: 16, paddingBottom: 12, gap: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { color: '#FFFFFF', fontSize: 20, lineHeight: 26, fontWeight: '700' },
  subtitle: { color: '#D5DEEC', fontSize: 13, lineHeight: 18 },
  switchBtn: { minHeight: 40, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: '#FFFFFF66', alignItems: 'center', justifyContent: 'center' },
  switchText: { color: '#FFFFFF', fontSize: 13, lineHeight: 18, fontWeight: '700' },
  avatarBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerBtn: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF1F' },
  dateBtn: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  dateText: { color: '#FFFFFF', fontSize: 15, lineHeight: 21, fontWeight: '700' },
  pressed: { opacity: 0.7 },
  scroll: { padding: 16, gap: 12 },
  loader: { marginTop: 40 },
  notice: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 12, alignItems: 'center' },
  noticeText: { fontSize: 14, lineHeight: 21, textAlign: 'center' },
  retry: { minHeight: 44, paddingHorizontal: 20, borderRadius: 12, borderWidth: 1, justifyContent: 'center' },
  retryText: { fontSize: 14, lineHeight: 20, fontWeight: '700' },
  empty: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 16, gap: 6 },
  emptyTitle: { fontSize: 16, lineHeight: 22, fontWeight: '700', textAlign: 'center' },
});
