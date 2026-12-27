import React from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useCheckoutTotals } from '@/features/order/useCheckoutTotals';
import { useCartStore } from '@/store/useCartStore';
import type { PaymentMethod } from '@/types/order';
import { confirmAction, showAlert } from '@/utils/alert';
import { useCheckoutPalette } from './checkoutPalette';

interface PaymentOption {
  id: PaymentMethod;
  title: string;
  /** Penjelasan yang muncul lewat tombol "?". */
  info: string;
  enabled: boolean;
}

const PaymentIcon: React.FC<{ method: PaymentMethod; color: string }> = ({ method, color }) => {
  if (Platform.OS !== 'web') {
    return (
      <ThemedText style={[styles.fallbackIcon, { color }]}>{method === 'QRIS' ? '▣' : '💵'}</ThemedText>
    );
  }

  if (method === 'QRIS') {
    return (
      <svg width="60" height="23" viewBox="36 36 1278 482" fill={color} aria-hidden="true">
        <path d="M47 196V66Q47 46 67 46H201M1303 356V487Q1303 507 1283 507H1149" fill="none" stroke={color} strokeWidth="20" />
        <path d="M113 114H175V358H298V437H113Q91 437 91 415V136Q91 114 113 114Z" />
        <path d="M214 114H399Q421 114 421 136V317H338V196H214Z" />
        <path fillRule="evenodd" d="M214 234H298V317H214ZM239 259V292H273V259Z" />
        <path d="M338 356H421V517H338Z" />
        <path d="M455 114H784V312H648L782 437H666L532 314V437H455V238H696V189H455Z" />
        <path d="M818 114H899V437H818Z" />
        <path d="M933 114H1258V196H1043V236H1258V437H933V356H1149V317H933Z" />
      </svg>
    );
  }

  return (
    <svg width="34" height="33" viewBox="44 40 716 692" fill={color} aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M318 235A193 193 0 1 0 704 235A193 193 0 1 0 318 235ZM484 98H539V125C575 135 598 160 600 188H547C547 172 532 163 512 163C490 163 480 172 480 185C480 200 495 205 525 213C575 225 602 245 602 285C602 315 575 340 539 347V374H484V347C445 338 420 312 420 282H473C476 297 490 306 512 306C535 306 548 298 548 283C548 268 535 262 505 256C450 243 427 225 427 187C427 155 450 133 484 125Z"
      />
      <path d="M44 455L180 403Q210 394 240 403L485 511C503 520 513 535 512 553C511 570 500 583 483 589C495 595 510 594 525 588L700 514C730 503 760 525 760 555C760 572 750 585 735 593L490 724Q472 735 450 726L205 625Q180 615 155 626L44 674Z" />
    </svg>
  );
};

/** Pilihan metode pembayaran. Default QRIS; COD hanya aktif untuk pesanan satu hari. */
export const PaymentMethodCard: React.FC = () => {
  const palette = useCheckoutPalette();
  const { paymentMethod, cashAvailable, voucher } = useCheckoutTotals();
  const setPaymentMethod = useCartStore((s) => s.setPaymentMethod);
  const setSelectedVoucher = useCartStore((s) => s.setSelectedVoucher);

  const options: PaymentOption[] = [
    {
      id: 'QRIS',
      title: 'QRIS',
      info: 'Scan kode QR lewat e-wallet atau m-banking. Pesanan diproses setelah pembayaran berhasil.',
      enabled: true,
    },
    {
      id: 'CASH',
      title: 'COD',
      info: 'Bayar tunai saat pesanan diantar atau diambil. Khusus untuk pesanan satu hari.',
      enabled: cashAvailable,
    },
  ];

  const showInfo = (option: PaymentOption) => showAlert(`Pembayaran ${option.title}`, option.info);

  const choose = async (option: PaymentOption) => {
    if (option.id === paymentMethod) return;
    if (!option.enabled) {
      // Alasan tidak bisa dipilih ada di penjelasannya
      showInfo(option);
      return;
    }
    if (voucher && !voucher.paymentMethods.includes(option.id)) {
      const proceed = await confirmAction(
        'Voucher Tidak Berlaku',
        `Voucher ${voucher.code} tidak bisa dipakai dengan ${option.title}. Ganti ke ${option.title} tanpa voucher?`,
        { confirmText: 'Ganti', tone: 'info' }
      );
      if (!proceed) return;
      setSelectedVoucher(null);
    }
    setPaymentMethod(option.id);
  };

  return (
    <View style={[styles.card, { backgroundColor: palette.cardBg }]}>
      <ThemedText style={[styles.cardTitle, { color: palette.cardTitle }]}>
        Metode Pembayaran
      </ThemedText>

      <View style={styles.optionsRow}>
        {options.map((option) => {
          const active = option.id === paymentMethod;
          return (
            <View
              key={option.id}
              style={[
                styles.optionBtn,
                {
                  backgroundColor: active ? palette.optionActiveBg : palette.optionBg,
                  borderColor: active ? palette.optionActiveBorder : palette.optionBorder,
                },
              ]}
            >
              {/* Area pilih menutupi seluruh kartu; tombol "?" berada di atasnya */}
              <Pressable
                onPress={() => choose(option)}
                style={({ pressed }) => [styles.selectArea, pressed && { backgroundColor: palette.optionActiveBg }]}
                accessibilityRole="radio"
                accessibilityState={{ selected: active, disabled: !option.enabled }}
                accessibilityLabel={`Bayar dengan ${option.title}${option.enabled ? '' : ' (khusus pesanan satu hari)'}`}
              />

              <View style={styles.titleRow}>
                <ThemedText style={[styles.optionTitle, { color: palette.optionText }, !option.enabled && styles.dimmed]}>
                  {option.title}
                </ThemedText>
                <Pressable
                  onPress={() => showInfo(option)}
                  style={({ pressed }) => [styles.helpBtn, pressed && styles.dimmed]}
                  accessibilityRole="button"
                  accessibilityLabel={`Penjelasan pembayaran ${option.title}`}
                >
                  <View style={[styles.helpCircle, { borderColor: palette.optionSubtext }]}>
                    <ThemedText style={[styles.helpMark, { color: palette.optionSubtext }]}>?</ThemedText>
                  </View>
                </Pressable>
              </View>

              <View style={[styles.iconWrapper, !option.enabled && styles.dimmed]}>
                <PaymentIcon method={option.id} color={palette.optionIconColor} />
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    padding: 16,
    gap: 14,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '500',
    letterSpacing: -0.2,
  },
  optionsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  optionBtn: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1.5,
    paddingLeft: 14,
    paddingRight: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 68,
    overflow: 'hidden',
  },
  selectArea: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  // Judul & ikon tidak menangkap sentuhan, jadi seluruh kartu tetap bisa ditekan untuk memilih
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    pointerEvents: 'box-none',
  },
  optionTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '500',
    pointerEvents: 'none',
  },
  // Lingkaran kecil di pojok kanan atas judul, area sentuhnya 32 x 44
  helpBtn: {
    width: 32,
    height: 44,
    marginRight: -16,
    paddingLeft: 3,
    paddingTop: 7,
    ...Platform.select({
      web: { cursor: 'pointer' },
    }),
  },
  helpCircle: {
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpMark: {
    fontSize: 8,
    lineHeight: 11,
    fontWeight: '600',
  },
  iconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  fallbackIcon: {
    fontSize: 22,
  },
  dimmed: {
    opacity: 0.45,
  },
});
