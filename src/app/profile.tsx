import React from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useCustomerLayout } from '@/hooks/use-customer-layout';
import { Brand } from '@/constants/theme';
import { useRouter } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset } from '@/constants/theme';
import { useAuthStore } from '@/store/useAuthStore';
import { isDriver, isOutletSeller } from '@/features/auth/roles';
import { useCurrentUser } from '@/features/auth/useCurrentUser';
import { useProfilePalette } from '@/components/profile/profilePalette';
import { ProfileHeroHeader } from '@/components/profile/ProfileHeroHeader';
import { ProfileIdentityCard } from '@/components/profile/ProfileIdentityCard';
import { ProfileOrderStatusBar } from '@/components/profile/ProfileOrderStatusBar';
import {
  ProfileMenuGroup,
  ProfileMenuItemProps,
} from '@/components/profile/ProfileMenuGroup';
import { ProfileThemeSwitch } from '@/components/profile/ProfileThemeSwitch';
import { ProfileLogoutButton } from '@/components/profile/ProfileLogoutButton';
import {
  MenuIconDetailProfile,
  MenuIconPassword,
  MenuIconAddress,
  MenuIconTheme,
  MenuIconKnowledge,
  MenuIconHelp,
  MenuIconReport,
  MenuIconAbout,
  MenuIconLanguage,
  MenuIconDriver,
  MenuIconOutlet,
} from '@/components/profile/ProfileIcons';

export default function ProfileScreen() {
  const palette = useProfilePalette();
  const router = useRouter();
  const { width } = useCustomerLayout();
  const isMobile = width <= 768;

  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  // Segarkan data user (mis. foto profil yang diganti dari perangkat lain).
  useCurrentUser();

  // Menu petugas: hanya untuk driver & penjual outlet
  const workMenuItems: ProfileMenuItemProps[] = [
    ...(isDriver(user?.roles)
      ? [
          {
            id: 'kiriman-saya',
            label: 'Kiriman Saya',
            icon: (color: string) => <MenuIconDriver size={20} color={color} />,
            onPress: () => router.push('/driver'),
          },
        ]
      : []),
    ...(isOutletSeller(user?.roles)
      ? [
          {
            id: 'pesanan-outlet',
            label: 'Pesanan Outlet',
            icon: (color: string) => <MenuIconOutlet size={20} color={color} />,
            onPress: () => router.push('/outlet'),
          },
        ]
      : []),
  ];

  // Menu Group 1: Akun & Tema
  const accountMenuItems: ProfileMenuItemProps[] = [
    {
      id: 'detail-profile',
      label: 'Detail Profile',
      icon: (color) => <MenuIconDetailProfile size={20} color={color} />,
      onPress: () => {
        if (isAuthenticated && user) {
          router.push('/profile-detail');
        } else {
          router.push('/login');
        }
      },
    },
    {
      id: 'kata-sandi',
      label: 'Kata Sandi',
      icon: (color) => <MenuIconPassword size={20} color={color} />,
      onPress: () => router.push('/forgot-password'),
    },
    {
      id: 'alamat',
      label: 'Alamat',
      icon: (color) => <MenuIconAddress size={20} color={color} />,
      onPress: () => router.push('/addresses'),
    },
    {
      id: 'tema',
      label: 'Tema',
      icon: (color) => <MenuIconTheme size={20} color={color} />,
      rightElement: <ProfileThemeSwitch size="medium" />,
    },
  ];

  // Menu Group 2: Bantuan & Informasi
  const supportMenuItems: ProfileMenuItemProps[] = [
    {
      id: 'pengetahuan',
      label: 'Pengetahuan',
      icon: (color) => <MenuIconKnowledge size={20} color={color} />,
      onPress: () => router.push('/knowledge'),
    },
    {
      id: 'bantuan',
      label: 'Bantuan',
      icon: (color) => <MenuIconHelp size={20} color={color} />,
      onPress: () => router.push('/help'),
    },
    {
      id: 'laporkan-masalah',
      label: 'Laporkan Masalah',
      icon: (color) => <MenuIconReport size={20} color={color} />,
      onPress: () => router.push('/report-problem'),
    },
    {
      id: 'tentang-luanna',
      label: 'Tentang Luanna',
      icon: (color) => <MenuIconAbout size={20} color={color} />,
      onPress: () => router.push('/about'),
    },
    {
      id: 'bahasa',
      label: 'Bahasa',
      icon: (color) => <MenuIconLanguage size={20} color={color} />,
      onPress: () => router.push('/language'),
    },
  ];

  return (
    <ThemedView style={[styles.container, { backgroundColor: palette.screenBg }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* 1. Artistic Top Cover Hero with Close (X) & PROFIL title */}
        <ProfileHeroHeader />

        {/* 2. Overlapping Baby Avatar + Name + @handle: Full width on mobile, max 600 on desktop */}
        <View
          style={[
            styles.identityWrapper,
            { maxWidth: isMobile ? '100%' : 600 },
          ]}
        >
          <ProfileIdentityCard />
        </View>

        {/* 3. Main Content Cards (Pesanan Saya, Menu Groups, Logout): Full width on mobile, max 600 on desktop */}
        <View
          style={[
            styles.bodyWrapper,
            { maxWidth: isMobile ? '100%' : 600 },
          ]}
        >
          {/* Section: Pesanan Saya (4 Status Action Buttons) */}
          <ProfileOrderStatusBar />

          {/* Section: Group Menu 1 (Detail Profile, Kata Sandi, Alamat, Tema) */}
          {workMenuItems.length > 0 ? <ProfileMenuGroup items={workMenuItems} /> : null}
          <ProfileMenuGroup items={accountMenuItems} />

          {/* Section: Group Menu 2 (Pengetahuan, Bantuan, Laporkan Masalah, Tentang Luanna, Bahasa) */}
          <ProfileMenuGroup items={supportMenuItems} />

          {/* Section: Standalone Log out Button or Guest Login */}
          {isAuthenticated ? (
            <ProfileLogoutButton />
          ) : (
            <View style={styles.guestRow}>
              <Pressable
                onPress={() => router.push('/login')}
                style={({ pressed }) => [
                  styles.guestBtn,
                  styles.guestLoginBtn,
                  pressed && styles.pressed,
                ]}
              >
                <ThemedText style={styles.guestLoginText}>Masuk ke Akun</ThemedText>
              </Pressable>
              <Pressable
                onPress={() => router.push('/register')}
                style={({ pressed }) => [
                  styles.guestBtn,
                  styles.guestRegisterBtn,
                  { borderColor: palette.cardBorder, backgroundColor: palette.cardBg },
                  pressed && styles.pressed,
                ]}
              >
                <ThemedText style={[styles.guestRegisterText, { color: palette.cardTitle }]}>
                  Daftar
                </ThemedText>
              </Pressable>
            </View>
          )}
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    width: '100%',
    paddingBottom: BottomTabInset + 40,
    alignItems: 'center',
  },
  identityWrapper: {
    width: '100%',
    paddingHorizontal: 0,
    alignItems: 'center',
    zIndex: 5,
  },
  bodyWrapper: {
    width: '100%',
    paddingHorizontal: 16,
    gap: 14,
    marginTop: 18,
  },
  guestRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  guestBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  guestLoginBtn: {
    backgroundColor: Brand.orange,
  },
  guestLoginText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  guestRegisterBtn: {
    borderWidth: 1,
  },
  guestRegisterText: {
    fontSize: 14,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
