import React, { useEffect, useState } from 'react';
import { Image, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { usePublishedHomeContent } from '@/features/home/useHomeContent';
import { useCustomerLayout } from '@/hooks/use-customer-layout';
import { resolveApiAssetUri } from '@/utils/apiAsset';

/** Sudah tampil di sesi ini. Web: sessionStorage (per tab, bertahan saat muat ulang); native: selama aplikasi terbuka. */
const SEEN_KEY = 'bubox-home-promo-seen';
let seenThisLaunch = false;

const readSeen = () => {
  if (seenThisLaunch) return true;
  try {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
};

const markSeen = () => {
  seenThisLaunch = true;
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(SEEN_KEY, '1');
  } catch {
    // tidak tersedia: cukup berlaku selama halaman terbuka
  }
};

const ASPECT = 3 / 4;
const MAX_WIDTH = 420;

/**
 * Pop-up promo beranda (gambar 3:4, tidak bisa diklik). Muncul sekali per sesi setelah gambarnya siap,
 * ditutup lewat tombol X, mengetuk area luar, atau tombol kembali / Escape.
 */
export function HomePromoPopup() {
  const { data } = usePublishedHomeContent();
  const { width, height } = useCustomerLayout();
  const popup = data?.popup ?? null;
  const uri = resolveApiAssetUri(popup?.imageUrl);
  const [visible, setVisible] = useState(false);

  // Tampilkan setelah gambar termuat (tidak muncul kotak kosong); tandai sudah tampil saat dibuka
  useEffect(() => {
    if (!uri || readSeen()) return;
    let cancelled = false;
    const open = () => {
      if (cancelled || readSeen()) return;
      markSeen();
      setVisible(true);
    };
    Image.prefetch(uri).then(open, open);
    return () => {
      cancelled = true;
    };
  }, [uri]);

  if (!visible || !uri) return null;

  // Lebar kartu: muat di layar (sisakan 20px kiri-kanan) dan tidak lebih tinggi dari 85% layar
  const maxByHeight = height > 0 ? (height * 0.85) * ASPECT : MAX_WIDTH;
  const cardWidth = Math.max(0, Math.min(MAX_WIDTH, (width || MAX_WIDTH) - 40, maxByHeight));

  const close = () => setVisible(false);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityRole="button" accessibilityLabel="Tutup promo" />
        <View style={[styles.card, { width: cardWidth, height: cardWidth / ASPECT }]} accessibilityRole="image" accessibilityLabel="Promo">
          <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          <Pressable
            onPress={close}
            style={({ pressed }) => [styles.closeBtn, pressed && styles.closePressed]}
            accessibilityRole="button"
            accessibilityLabel="Tutup promo"
            hitSlop={8}
          >
            {Platform.OS === 'web' ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            ) : (
              <ThemedText style={styles.closeFallback}>✕</ThemedText>
            )}
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#FDE8E3',
    ...Platform.select({
      web: { boxShadow: '0 16px 40px rgba(0, 0, 0, 0.35)' },
      default: { elevation: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.3, shadowRadius: 16 },
    }),
  },
  closeBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      web: { cursor: 'pointer', boxShadow: '0 2px 8px rgba(0, 0, 0, 0.2)' },
      default: { elevation: 4 },
    }),
  },
  closePressed: {
    opacity: 0.8,
    transform: [{ scale: 0.94 }],
  },
  closeFallback: {
    color: '#111827',
    fontSize: 18,
    fontWeight: '700',
  },
});
