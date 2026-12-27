import { useRouter } from 'expo-router';
import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { hasAdminAccess } from '@/features/auth/adminAccess';
import { useHydrated } from '@/hooks/use-hydrated';
import { useTheme } from '@/hooks/use-theme';
import { useAuthStore } from '@/store/useAuthStore';

interface NotFoundScreenProps {
  /** Dibuka dari area admin: staf ditawari kembali ke Panel Admin, bukan Beranda. */
  inAdminArea?: boolean;
}

/**
 * Layar 404. Dipakai untuk alamat yang tidak ada dan layar admin yang tidak boleh dibuka;
 * teksnya sengaja sama supaya tidak memberi tahu bahwa halamannya sebenarnya ada.
 */
export const NotFoundScreen: React.FC<NotFoundScreenProps> = ({ inAdminArea = false }) => {
  const theme = useTheme();
  const router = useRouter();
  const hydrated = useHydrated();
  const isStaff = useAuthStore((s) => hasAdminAccess(s.user?.roles));
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const toAdmin = inAdminArea && isStaff;

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <ThemedText style={[styles.code, { color: theme.primary }]}>404</ThemedText>
      <ThemedText style={[styles.title, { color: theme.text }]} accessibilityRole="header">
        Halaman tidak ditemukan
      </ThemedText>
      <ThemedText style={[styles.message, { color: theme.textSecondary }]}>
        Alamat yang Anda buka tidak ada atau sudah dipindahkan.
      </ThemedText>
      <Pressable
        onPress={() => router.replace(toAdmin ? '/admin' : '/')}
        accessibilityRole="button"
        style={({ pressed }) => [styles.btn, clickable, { backgroundColor: theme.primary, opacity: pressed ? 0.85 : 1 }]}
      >
        <ThemedText style={[styles.btnText, { color: theme.onPrimary }]}>{toAdmin ? 'Ke Panel Admin' : 'Kembali ke Beranda'}</ThemedText>
      </Pressable>
      {hydrated && !isAuthenticated ? (
        <Pressable onPress={() => router.replace('/login')} accessibilityRole="button" style={[styles.link, clickable]}>
          <ThemedText style={[styles.btnText, { color: theme.primary }]}>Masuk ke Akun</ThemedText>
        </Pressable>
      ) : null}
    </View>
  );
};

const clickable = Platform.select({ web: { cursor: 'pointer' } as object, default: {} }) as object;

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 },
  code: { fontSize: 88, lineHeight: 100, fontWeight: '800', letterSpacing: 2 },
  title: { fontSize: 20, lineHeight: 28, fontWeight: '700', textAlign: 'center' },
  message: { fontSize: 14, lineHeight: 21, textAlign: 'center', maxWidth: 320 },
  btn: { marginTop: 16, minHeight: 46, paddingHorizontal: 26, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 14, lineHeight: 20, fontWeight: '700' },
  link: { minHeight: 44, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
});
