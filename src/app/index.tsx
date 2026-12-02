import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  LayoutChangeEvent,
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
import { useAuthStore } from '@/store/useAuthStore';
import { HomeContentSections } from '@/components/home/HomeSections';
import { HomePromoPopup } from '@/components/home/HomePromoPopup';
import { ProfileBottomSheetModal } from '@/components/profile/ProfileBottomSheetModal';

// Foto hero: di web disajikan dari /public agar <img> sudah ada di HTML statis (tampil sebelum JS siap);
// di aplikasi native memakai aset bundel.
const HERO_IMAGE_WEB = '/images/home-hero.jpg';
const babyHeroImage = require('@/assets/images/baby-hero.jpg');
/** Rasio asli foto hero (lebar / tinggi) untuk menghitung posisi titik fokus saat object-fit: cover. */
const HERO_IMAGE_ASPECT = 768 / 1376;
/**
 * Titik fokus foto saat hero menyusut, sebagai pecahan tinggi foto dari atas: tengah 3/4 bagian atas
 * (area wajah). Saat hero menyusut, foto digeser turun sedikit demi sedikit sehingga strip yang tersisa
 * memperlihatkan titik ini, bukan bagian bawah foto.
 */
const HERO_FOCUS_Y = 0.375;
/**
 * Posisi vertikal potongan foto saat hero penuh (object-position, pecahan sisa foto yang terpotong di atas):
 * sedikit di atas tengah agar wajah & botol bayi tetap di tengah hero.
 */
const HERO_CROP_Y = 0.45;

/**
 * Pergeseran foto mengikuti scroll. Browser yang mendukung scroll-driven animation menggerakkannya sendiri
 * (sinkron dengan scroll, tanpa JS per frame); browser lain memakai requestAnimationFrame.
 */
const HERO_FOCUS_CSS = `
@keyframes home-hero-focus { from { transform: translate3d(0, 0, 0); } to { transform: translate3d(0, var(--hero-shift, 0px), 0); } }
.home-hero-focus { animation: home-hero-focus linear both; animation-timeline: --home-scroll; animation-range: 0px var(--hero-travel, 1px); }
`;

const supportsScrollTimeline = () =>
  typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('animation-timeline: --a');

/** Tinggi hero saat tergulir (tetap menempel di atas): cukup untuk tombol atas + LUANNA + tombol Pesan. */
const HERO_MIN_HEIGHT = 196;
/** Slogan disembunyikan saat sisa tinggi hero tinggal sebanyak ini di atas HERO_MIN_HEIGHT (hampir menyusut penuh). */
const SLOGAN_HIDE_BEFORE = 90;
/** Tinggi minimum hero penuh (layar sangat pendek): tetap muat tombol atas, LUANNA, slogan, dan Pesan. */
const HERO_FULL_MIN = 340;
/**
 * Tinggi hero penuh di web: 3/4 tinggi layar. Murni CSS, tidak menunggu JS. svh (layar terkecil, saat
 * bilah alamat tampil) dipakai agar tinggi tidak berubah ketika bilah alamat browser HP muncul/hilang.
 */
const HERO_HEIGHT_WEB = `max(${HERO_FULL_MIN}px, 75svh)`;

/**
 * Beranda. Hero adalah bagian pertama dari daftar yang digulir dan "menempel" (position: sticky)
 * dengan top negatif: saat digulir hero bergeser ke atas sampai tersisa HERO_MIN_HEIGHT, lalu diam
 * sementara konten di bawahnya lanjut tergulir. Semua dikerjakan CSS sehingga halaman langsung bisa
 * digulir sejak HTML statis tampil (sebelum JavaScript selesai dimuat) dan tanpa re-render per scroll.
 */
export default function HomeScreen() {
  const router = useRouter();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useCustomerLayout();

  const [isProfileSheetOpen, setIsProfileSheetOpen] = useState(false);
  // Tinggi hero penuh (hasil layout) & apakah slogan disembunyikan karena hero hampir menyusut penuh.
  // Hanya berubah saat melewati ambang, jadi tidak ada render ulang di setiap gerakan scroll.
  const [heroSize, setHeroSize] = useState({ width: 0, height: 0 });
  const [sloganHidden, setSloganHidden] = useState(false);
  const scrollRef = useRef<ScrollView | null>(null);
  const heroImageRef = useRef<HTMLImageElement | null>(null);

  const handleHeroLayout = (e: LayoutChangeEvent) =>
    setHeroSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height });

  /**
   * Web: saat hero menyusut, foto digeser turun sebanding dengan jarak scroll sampai titik fokus tepat di
   * tengah strip yang tersisa; slogan dilipat saat hero hampir menyusut penuh. Listener scroll langsung di
   * elemen DOM + requestAnimationFrame (bukan onScroll React yang dibatasi), dan tanpa setState per frame.
   */
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = (scrollRef.current as unknown as { getScrollableNode?: () => HTMLElement } | null)?.getScrollableNode?.();
    const img = heroImageRef.current;
    const { width, height } = heroSize;
    const travel = height - HERO_MIN_HEIGHT;
    if (!node || !img || width === 0 || travel <= 0) return;

    // object-fit: cover + object-position HERO_CROP_Y → tinggi foto tampil & potongan atasnya
    const shownHeight = Math.max(height, width / HERO_IMAGE_ASPECT);
    const cropTop = (shownHeight - height) * HERO_CROP_Y;
    const focusY = HERO_FOCUS_Y * shownHeight - cropTop;
    const shift = Math.max(0, height - HERO_MIN_HEIGHT / 2 - focusY);
    const hideAt = travel - SLOGAN_HIDE_BEFORE;

    const cssDriven = supportsScrollTimeline();
    if (cssDriven) {
      node.style.setProperty('scroll-timeline', '--home-scroll block');
      img.style.setProperty('--hero-shift', `${shift.toFixed(1)}px`);
      img.style.setProperty('--hero-travel', `${travel.toFixed(1)}px`);
      img.classList.add('home-hero-focus');
    }

    // Foto (hanya browser tanpa scroll-driven animation): sekali per frame
    let frame = 0;
    const moveImage = () => {
      frame = 0;
      const offset = shift * Math.min(Math.max(node.scrollTop / travel, 0), 1);
      img.style.transform = offset > 0 ? `translate3d(0, ${offset.toFixed(1)}px, 0)` : '';
    };
    // Slogan: langsung dari event scroll; React tidak me-render ulang selama nilainya sama
    const onScroll = () => {
      setSloganHidden(node.scrollTop > hideAt);
      if (!cssDriven && !frame) frame = requestAnimationFrame(moveImage);
    };
    node.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      node.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [heroSize]);

  // Native: tinggi hero dihitung dari tinggi layar; hero ikut tergulir biasa (tanpa sticky)
  const nativeHeroHeight = Math.max(Math.round(windowHeight * 0.75), HERO_FULL_MIN);
  const heroBoxStyle =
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

  return (
    <ThemedView style={styles.container}>
      {Platform.OS === 'web' ? <style>{HERO_FOCUS_CSS}</style> : null}
      <ScrollView
        ref={scrollRef}
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. HERO: elemen pertama daftar, menempel saat tersisa HERO_MIN_HEIGHT */}
        <View style={[styles.heroHeader, heroBoxStyle]} onLayout={handleHeroLayout}>
          {Platform.OS === 'web' ? (
            <img
              ref={heroImageRef}
              src={HERO_IMAGE_WEB}
              alt=""
              fetchPriority="high"
              decoding="async"
              draggable={false}
              style={webHeroImageStyle}
            />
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

        {/* 2. KONTEN BERANDA: Info terbaru, Kebanggaan kami, Testimoni (diatur admin di Konten Beranda) */}
        <View style={styles.feed}>
          <HomeContentSections />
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

      {/* Pop-up promo: sekali per sesi saat beranda dibuka (diatur admin di Konten Beranda) */}
      <HomePromoPopup />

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
  objectPosition: `50% ${HERO_CROP_Y * 100}%`,
  userSelect: 'none',
  willChange: 'transform',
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
});
