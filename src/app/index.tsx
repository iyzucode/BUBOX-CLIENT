import React, { useState } from 'react';
import {
  Image,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useCustomerLayout } from '@/hooks/use-customer-layout';
import { Brand } from '@/constants/theme';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useThemeContext } from '@/context/ThemeContext';
import { useAuthStore } from '@/store/useAuthStore';
import { ProfileBottomSheetModal } from '@/components/profile/ProfileBottomSheetModal';

// Foto hero: di web disajikan dari /public agar <img> sudah ada di HTML statis (tampil sebelum JS siap);
// di aplikasi native memakai aset bundel.
const HERO_IMAGE_WEB = '/images/home-hero.jpg';
const babyHeroImage = require('@/assets/images/baby-hero.jpg');

/** Tinggi hero saat tergulir (tetap menempel di atas): cukup untuk tombol atas + LUANNA + tombol Pesan. */
const HERO_MIN_HEIGHT = 196;
/** Slogan disembunyikan saat sisa tinggi hero tinggal sebanyak ini di atas HERO_MIN_HEIGHT (hampir menyusut penuh). */
const SLOGAN_HIDE_BEFORE = 90;
/** Tinggi hero penuh di web: ±82% tinggi layar, dibatasi 640–760px. Murni CSS, tidak menunggu JS. */
const HERO_HEIGHT_WEB = 'clamp(640px, 82vh, 760px)';

/**
 * Beranda. Hero adalah bagian pertama dari daftar yang digulir dan "menempel" (position: sticky)
 * dengan top negatif: saat digulir hero bergeser ke atas sampai tersisa HERO_MIN_HEIGHT, lalu diam
 * sementara konten di bawahnya lanjut tergulir. Semua dikerjakan CSS sehingga halaman langsung bisa
 * digulir sejak HTML statis tampil (sebelum JavaScript selesai dimuat) dan tanpa re-render per scroll.
 */
export default function HomeScreen() {
  const router = useRouter();
  const { theme, isDark } = useThemeContext();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useCustomerLayout();

  const [isProfileSheetOpen, setIsProfileSheetOpen] = useState(false);
  // Tinggi hero penuh (hasil layout) & apakah slogan disembunyikan karena hero hampir menyusut penuh.
  // Hanya berubah saat melewati ambang, jadi tidak ada render ulang di setiap gerakan scroll.
  const [heroHeight, setHeroHeight] = useState(0);
  const [sloganHidden, setSloganHidden] = useState(false);
  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (Platform.OS !== 'web' || heroHeight === 0) return;
    const hideAt = heroHeight - HERO_MIN_HEIGHT - SLOGAN_HIDE_BEFORE;
    setSloganHidden(e.nativeEvent.contentOffset.y > hideAt);
  };
  const handleHeroLayout = (e: LayoutChangeEvent) => setHeroHeight(e.nativeEvent.layout.height);

  // Native: tinggi hero dihitung dari tinggi layar; hero ikut tergulir biasa (tanpa sticky)
  const nativeHeroHeight = Math.min(Math.max(Math.round(windowHeight * 0.82), 640), 760);
  const heroSize =
    Platform.OS === 'web'
      ? ({
          height: HERO_HEIGHT_WEB,
          position: 'sticky',
          top: `calc(${HERO_MIN_HEIGHT}px - ${HERO_HEIGHT_WEB})`,
        } as any)
      : { height: nativeHeroHeight };

  const topBarTop = insets.top > 0 ? insets.top + 14 : 20;

  // Belum login → ke halaman login dulu, lalu kembali ke tujuan setelah berhasil masuk.
  const goTo = (path: '/order' | '/orders', params?: Record<string, string>) => {
    if (!isAuthenticated) {
      router.push({ pathname: '/login', params: { redirect: path } });
      return;
    }
    router.push(params ? { pathname: path, params } : path);
  };

  const cardBg = { backgroundColor: isDark ? '#232326' : '#FDE8E3' };

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={handleScroll}
      >
        {/* 1. HERO: elemen pertama daftar, menempel saat tersisa HERO_MIN_HEIGHT */}
        <View style={[styles.heroHeader, heroSize]} onLayout={handleHeroLayout}>
          {Platform.OS === 'web' ? (
            <img src={HERO_IMAGE_WEB} alt="" fetchPriority="high" decoding="async" draggable={false} style={webHeroImageStyle} />
          ) : (
            <Image source={babyHeroImage} style={styles.heroImage} resizeMode="cover" />
          )}

          {/* Vignette untuk kontras tombol atas dan teks bawah */}
          <View style={styles.gradientOverlay} />

          {/* Brand & CTA di bagian bawah hero (tetap terlihat saat hero menyusut) */}
          <View style={styles.heroBottomContent}>
            <ThemedText style={styles.brandTitle}>LUANNA</ThemedText>
            {/* Slogan dilipat saat hero hampir menyusut penuh agar hero bisa lebih pendek */}
            <View style={[styles.slogan, sloganHidden && styles.sloganHidden]} aria-hidden={sloganHidden}>
              <ThemedText style={styles.brandSubtitle}>your baby</ThemedText>
              <ThemedText style={styles.brandSubtitle}>our story</ThemedText>
            </View>

            <Pressable
              onPress={() => goTo('/order')}
              style={({ pressed }) => [styles.pesanButton, pressed && styles.pesanButtonPressed]}
              accessibilityLabel="Pesan Katering MPASI"
              accessibilityRole="button"
            >
              <ThemedText style={styles.pesanButtonText}>Pesan</ThemedText>
            </Pressable>
          </View>
        </View>

        {/* 2. KONTEN BERANDA */}
        <View style={styles.feed}>
          {/* Section 1: Info terbaru */}
          <View style={styles.sectionContainer}>
            <ThemedText style={[styles.sectionHeading, { color: theme.text }]}>Info terbaru</ThemedText>
            <View style={[styles.blueprintCardLarge, cardBg]} />
          </View>

          {/* Section 2: Kebanggan kami */}
          <View style={styles.sectionContainer}>
            <ThemedText style={[styles.sectionHeading, { color: theme.text }]}>Kebanggan kami</ThemedText>
            <View style={styles.blueprintRow}>
              <View style={[styles.blueprintCardColumn, cardBg]} />
              <View style={[styles.blueprintCardColumn, cardBg]} />
              <View style={[styles.blueprintCardColumn, cardBg]} />
            </View>
          </View>

          {/* Section 3: Testimoni */}
          <View style={styles.sectionContainer}>
            <ThemedText style={[styles.sectionHeading, { color: theme.text }]}>Testimoni</ThemedText>
            <View style={[styles.blueprintCardLarge, cardBg]} />
          </View>
        </View>
      </ScrollView>

      {/* Tombol atas (Pesanan & Profil): lapisan tetap di atas layar, di luar daftar yang digulir */}
      <View style={[styles.topBarWrap, { top: topBarTop }]} pointerEvents="box-none">
        <View style={styles.topBar} pointerEvents="box-none">
          {/* Cart Button */}
          <Pressable
            onPress={() => goTo('/orders', { tab: 'all' })}
            style={({ pressed }) => [styles.circleButton, pressed && styles.buttonPressed]}
            accessibilityLabel="Pesanan Saya"
            accessibilityRole="button"
          >
            {Platform.OS === 'web' ? (
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#111827"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="9" cy="21" r="1.5" />
                <circle cx="20" cy="21" r="1.5" />
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
              </svg>
            ) : (
              <ThemedText style={styles.emojiIcon}>🛒</ThemedText>
            )}
          </Pressable>

          {/* User Profile Button - Routes to /login if guest, opens Bottom Sheet if logged in */}
          <Pressable
            onPress={() => {
              if (!isAuthenticated) {
                router.push('/login');
              } else {
                setIsProfileSheetOpen(true);
              }
            }}
            style={({ pressed }) => [styles.circleButton, pressed && styles.buttonPressed]}
            accessibilityLabel={isAuthenticated ? 'Menu Profil' : 'Masuk ke Akun'}
            accessibilityRole="button"
          >
            {Platform.OS === 'web' ? (
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#111827"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            ) : (
              <ThemedText style={styles.emojiIcon}>👤</ThemedText>
            )}
          </Pressable>
        </View>
      </View>

      {/* Profile Bottom Sheet Modal */}
      <ProfileBottomSheetModal visible={isProfileSheetOpen} onClose={() => setIsProfileSheetOpen(false)} />
    </ThemedView>
  );
}

/** Foto hero di web: <img> biasa (bukan <Image>) supaya ikut dirender di HTML statis. */
const webHeroImageStyle: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
  objectPosition: 'center',
  userSelect: 'none',
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
  },
  scrollView: {
    flex: 1,
    ...Platform.select({
      web: {
        overscrollBehaviorY: 'contain' as any,
      },
    }),
  },
  scrollContent: {
    width: '100%',
    alignSelf: 'center',
    paddingBottom: 48,
  },
  heroHeader: {
    zIndex: 10,
    width: '100%',
    overflow: 'hidden',
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    backgroundColor: Brand.navy,
    ...Platform.select({
      web: {
        boxShadow: '0 10px 24px -4px rgba(0, 0, 0, 0.18)',
      },
      default: {
        elevation: 8,
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.18,
        shadowRadius: 10,
      },
    }),
  },
  heroImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  gradientOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    ...Platform.select({
      web: {
        backgroundImage:
          'linear-gradient(180deg, rgba(0, 0, 0, 0.28) 0%, rgba(0, 0, 0, 0) 24%, rgba(0, 0, 0, 0.04) 52%, rgba(0, 0, 0, 0.58) 100%)',
      },
      default: {
        backgroundColor: 'rgba(0, 0, 0, 0.12)',
      },
    }),
  },
  topBarWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 20,
    alignItems: 'center',
  },
  topBar: {
    width: '100%',
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  circleButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      web: {
        boxShadow: '0 4px 14px rgba(0, 0, 0, 0.22)',
        cursor: 'pointer',
        transition: 'transform 0.15s ease',
      },
      default: {
        elevation: 6,
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.22,
        shadowRadius: 6,
      },
    }),
  },
  buttonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.94 }],
  },
  emojiIcon: {
    fontSize: 20,
  },
  heroBottomContent: {
    position: 'absolute',
    left: 22,
    bottom: 24,
    zIndex: 15,
  },
  brandTitle: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: 2,
    ...Platform.select({
      web: {
        textShadow: '0 2px 8px rgba(0, 0, 0, 0.55)',
      },
      default: {
        textShadowColor: 'rgba(0, 0, 0, 0.55)',
        textShadowOffset: { width: 0, height: 2 },
        textShadowRadius: 8,
      },
    }),
  },
  slogan: {
    maxHeight: 54,
    overflow: 'hidden',
    ...Platform.select({
      web: {
        transition: 'max-height 0.22s ease, opacity 0.18s ease',
      },
    }),
  },
  sloganHidden: {
    maxHeight: 0,
    opacity: 0,
  },
  brandSubtitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '400',
    lineHeight: 25,
    opacity: 0.96,
    ...Platform.select({
      web: {
        textShadow: '0 2px 6px rgba(0, 0, 0, 0.55)',
      },
      default: {
        textShadowColor: 'rgba(0, 0, 0, 0.55)',
        textShadowOffset: { width: 0, height: 2 },
        textShadowRadius: 6,
      },
    }),
  },
  pesanButton: {
    backgroundColor: Brand.orange,
    paddingVertical: 9,
    paddingHorizontal: 36,
    borderRadius: 24,
    alignSelf: 'flex-start',
    marginTop: 14,
    ...Platform.select({
      web: {
        boxShadow: '0 4px 14px rgba(0, 0, 0, 0.22)',
        cursor: 'pointer',
        transition: 'transform 0.15s ease',
      },
      default: {
        elevation: 5,
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.22,
        shadowRadius: 5,
      },
    }),
  },
  pesanButtonPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.96 }],
  },
  pesanButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  feed: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  sectionContainer: {
    marginTop: 22,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 10,
    letterSpacing: 0.2,
  },
  blueprintCardLarge: {
    width: '100%',
    height: 190,
    borderRadius: 20,
  },
  blueprintRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  blueprintCardColumn: {
    flex: 1,
    height: 170,
    borderRadius: 20,
  },
});
