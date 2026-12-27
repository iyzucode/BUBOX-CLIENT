import React, { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

import { ThemedText } from '@/components/themed-text';
import { OrderBreakdown } from '@/components/order/OrderBreakdown';
import { StatusBadge } from '@/components/order/StatusBadge';
import { AdminIcon } from '@/components/ui/AdminIcon';
import { ScreenHeaderBar } from '@/components/ui/ScreenHeaderBar';
import { Brand } from '@/constants/theme';
import { useThemeContext } from '@/context/ThemeContext';
import { formatRupiah, paymentCheckMessage, toneColors } from '@/features/order/orderStatus';
import { renderQrisImage } from '@/features/order/qrisImage';
import { formatCountdown, useCountdown } from '@/features/order/useCountdown';
import { useCancelOrder, useCheckPayment, useOrderDetail, usePaymentStatus } from '@/features/order/useOrders';
import { useCustomerLayout } from '@/hooks/use-customer-layout';
import { getApiErrorMessage } from '@/services/apiError';
import type { OrderDetail } from '@/types/order';
import { confirmAction, showAlert } from '@/utils/alert';
import { downloadBlob, saveImageFile, shareImageFile } from '@/utils/imageFile';

const PAID_STATUSES = ['PAID', 'IN_PROGRESS', 'COMPLETED'];

const qrisFileName = (order: OrderDetail) => `QRIS-${order.orderNumber}.png`;

/** Simpan gambar QRIS. Web: unduh PNG (iOS: lewat share sheet). Ponsel: buka gambar QR di browser. */
async function saveQris(order: OrderDetail) {
  if (Platform.OS !== 'web') {
    if (order.payment?.qrUrl) await WebBrowser.openBrowserAsync(order.payment.qrUrl);
    return;
  }
  await saveImageFile(await renderQrisImage(order), qrisFileName(order));
}

/** Bagikan gambar QRIS lewat menu bagikan perangkat. Bila tidak didukung browser, gambarnya diunduh. */
async function shareQris(order: OrderDetail) {
  const message = `QRIS LUANNA ${order.orderNumber} · ${formatRupiah(order.grandTotal)}`;
  if (Platform.OS !== 'web') {
    await Share.share({ message: `${message}\n${order.payment?.qrUrl ?? ''}`.trim() });
    return;
  }
  const image = await renderQrisImage(order);
  if ((await shareImageFile(image, qrisFileName(order), message)) === 'unsupported') {
    downloadBlob(image, qrisFileName(order));
    showAlert('Gambar QRIS Diunduh', 'Browser ini belum mendukung menu bagikan. Kirim gambarnya dari folder unduhan.');
  }
}

/** Halaman pembayaran QRIS: tampilkan QR & pantau status (ringan) sampai dibayar. */
export default function PaymentScreen() {
  // from=orders: dibuka dari Pesanan Saya / Detail Pesanan → tombol kembali; selain itu (alur pemesanan) → Beranda.
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const openedFromOrders = from === 'orders';
  const router = useRouter();
  const { theme, isDark } = useThemeContext();
  const { width } = useCustomerLayout();
  const isDesktop = width > 768;

  // Detail lengkap diambil sekali; yang di-poll tiap 5 detik hanya status pembayaran.
  const { data: order, isLoading, isError, refetch } = useOrderDetail(id);
  usePaymentStatus(id, order?.statusCode);

  const cancelOrder = useCancelOrder();
  const checkPayment = useCheckPayment();
  const remaining = useCountdown(order?.paymentDueAt);
  const [qrAction, setQrAction] = useState<'share' | 'save' | null>(null);

  const cardBg = isDark ? '#18181B' : '#FFFFFF';
  const goHome = () => router.replace('/');
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/orders'));
  const goToDetail = () => router.replace({ pathname: '/order-detail', params: { id: id ?? '' } });

  const handleCancel = async () => {
    if (!id) return;
    const ok = await confirmAction('Batalkan Pesanan?', 'QR pembayaran akan ditutup dan pesanan dibatalkan.', 'Batalkan');
    if (!ok) return;
    cancelOrder.mutate(
      { id },
      { onError: (error) => showAlert('Gagal Membatalkan', getApiErrorMessage(error, 'Pesanan tidak dapat dibatalkan.'), { tone: 'error' }) }
    );
  };

  // Bila ternyata sudah dibayar, detail pesanan diambil ulang dan layar berganti ke "Pembayaran Berhasil"
  const handleCheckPayment = () => {
    if (!id) return;
    checkPayment.mutate(id, {
      onError: (error) =>
        showAlert('Gagal Mengecek', getApiErrorMessage(error, 'Status pembayaran belum bisa dicek. Coba lagi sebentar.'), { tone: 'error' }),
    });
  };

  const runQrAction = async (action: 'share' | 'save') => {
    if (!order?.payment || qrAction) return;
    setQrAction(action);
    try {
      await (action === 'share' ? shareQris(order) : saveQris(order));
    } catch {
      showAlert(action === 'share' ? 'Gagal Membagikan' : 'Gagal Menyimpan', 'Gambar QRIS tidak dapat dibuat. Coba lagi.', { tone: 'error' });
    } finally {
      setQrAction(null);
    }
  };

  const renderBody = () => {
    if (isLoading) {
      return (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      );
    }

    if (isError || !order) {
      return (
        <View style={[styles.sectionCard, styles.centerCard, { backgroundColor: cardBg, borderColor: theme.border }]}>
          <ThemedText style={[styles.title, { color: theme.text }]}>Pesanan tidak ditemukan</ThemedText>
          <Pressable onPress={() => refetch()} style={[styles.primaryBtn, { backgroundColor: theme.primary }]}>
            <ThemedText style={styles.primaryBtnText}>Coba Lagi</ThemedText>
          </Pressable>
        </View>
      );
    }

    // Sudah dibayar
    if (PAID_STATUSES.includes(order.statusCode)) {
      const good = toneColors('success', isDark);
      return (
        <View style={[styles.sectionCard, styles.centerCard, { backgroundColor: cardBg, borderColor: theme.border }]}>
          <View style={[styles.resultIcon, { backgroundColor: good.bg }]}>
            <ThemedText style={[styles.resultIconText, { color: good.text }]}>✓</ThemedText>
          </View>
          <ThemedText style={[styles.title, { color: theme.text }]}>Pembayaran Berhasil</ThemedText>
          <ThemedText style={[styles.amount, { color: theme.text }]}>{formatRupiah(order.grandTotal)}</ThemedText>
          <ThemedText style={[styles.muted, { color: theme.textSecondary }]}>{order.orderNumber}</ThemedText>
          <Pressable onPress={goToDetail} style={[styles.primaryBtn, { backgroundColor: theme.primary }]}>
            <ThemedText style={styles.primaryBtnText}>Lihat Pesanan</ThemedText>
          </Pressable>
        </View>
      );
    }

    // Ditutup tanpa pembayaran (kedaluwarsa / dibatalkan)
    if (order.statusCode !== 'AWAITING_PAYMENT') {
      const bad = toneColors('danger', isDark);
      return (
        <View style={[styles.sectionCard, styles.centerCard, { backgroundColor: cardBg, borderColor: theme.border }]}>
          <View style={[styles.resultIcon, { backgroundColor: bad.bg }]}>
            <ThemedText style={[styles.resultIconText, { color: bad.text }]}>✕</ThemedText>
          </View>
          <StatusBadge kind="order" status={order.statusCode} />
          <ThemedText style={[styles.muted, { color: theme.textSecondary }]}>
            {order.cancelReason ?? 'Pesanan ini sudah tidak dapat dibayar.'}
          </ThemedText>
          <Pressable onPress={() => router.replace('/order')} style={[styles.primaryBtn, { backgroundColor: theme.primary }]}>
            <ThemedText style={styles.primaryBtnText}>Pesan Lagi</ThemedText>
          </Pressable>
        </View>
      );
    }

    // Menunggu pembayaran
    const expired = remaining === 0;
    const timer = toneColors(expired ? 'danger' : 'warning', isDark);
    const qrUrl = order.payment?.qrUrl;

    return (
      <>
        {/* Nomor pesanan */}
        <View style={[styles.orderNumberCard, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText style={[styles.orderNumber, { color: theme.text }]} selectable>
            {order.orderNumber}
          </ThemedText>
        </View>

        {/* Nominal + QR */}
        <View style={[styles.sectionCard, styles.qrCard, { backgroundColor: theme.backgroundElement, borderColor: 'transparent' }]}>
          <ThemedText style={[styles.amount, { color: theme.text }]}>{formatRupiah(order.grandTotal)}</ThemedText>
          <View
            style={[styles.timerPill, { backgroundColor: timer.bg }]}
            accessibilityLabel={expired ? undefined : `Sisa waktu bayar ${formatCountdown(remaining)}`}
          >
            <ThemedText style={[styles.timerText, { color: timer.text }]}>
              {expired ? 'Waktu pembayaran habis' : formatCountdown(remaining)}
            </ThemedText>
          </View>

          <View style={styles.qrFrame}>
            <View style={[styles.qrisBand, { backgroundColor: isDark ? '#2A2A2E' : Brand.navy }]}>
              <ThemedText style={styles.qrisBandText}>QRIS</ThemedText>
            </View>
            <View style={styles.qrBox}>
              {qrUrl ? (
                <Image
                  source={{ uri: qrUrl }}
                  style={[styles.qrImage, expired && styles.qrExpired]}
                  contentFit="contain"
                  accessibilityLabel="Kode QR QRIS"
                />
              ) : (
                <ActivityIndicator color={Brand.navy} />
              )}
            </View>
          </View>

          <View style={styles.qrActions}>
            {([
              ['share', 'share', 'Bagikan', 'Bagikan gambar QRIS'],
              ['save', 'download', 'Simpan', 'Simpan gambar QRIS'],
            ] as const).map(([action, icon, label, a11yLabel]) => (
              <Pressable
                key={action}
                onPress={() => runQrAction(action)}
                disabled={!qrUrl || expired || qrAction !== null}
                accessibilityRole="button"
                accessibilityLabel={a11yLabel}
                hitSlop={{ top: 5, bottom: 5 }}
                style={({ pressed }) => [
                  styles.qrActionBtn,
                  {
                    backgroundColor: isDark ? '#2A2A2E' : Brand.navy,
                    opacity: !qrUrl || expired ? 0.5 : pressed ? 0.85 : 1,
                  },
                  styles.clickable,
                ]}
              >
                {qrAction === action ? (
                  <ActivityIndicator size={16} color="#FFFFFF" />
                ) : (
                  <AdminIcon name={icon} size={16} color="#FFFFFF" />
                )}
                <ThemedText style={styles.qrActionText}>{label}</ThemedText>
              </Pressable>
            ))}
          </View>

          <Pressable
            onPress={handleCheckPayment}
            disabled={checkPayment.isPending}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.actionBtn,
              { backgroundColor: theme.primary, opacity: checkPayment.isPending ? 0.6 : pressed ? 0.85 : 1 },
              styles.clickable,
            ]}
          >
            {checkPayment.isPending ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <ThemedText style={styles.actionBtnText}>Cek Status Pembayaran</ThemedText>
            )}
          </Pressable>

          <View style={styles.waitingRow} accessibilityLiveRegion="polite">
            {checkPayment.data ? (
              <ThemedText style={[styles.muted, { color: theme.textSecondary }]}>{paymentCheckMessage(checkPayment.data, checkPayment.submittedAt)}</ThemedText>
            ) : (
              <>
                <ActivityIndicator size="small" color={theme.primary} />
                <ThemedText style={[styles.muted, { color: theme.textSecondary }]}>Menunggu pembayaran…</ThemedText>
              </>
            )}
          </View>

          <Pressable
            onPress={handleCancel}
            disabled={cancelOrder.isPending}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.actionBtn,
              { backgroundColor: Brand.red, opacity: cancelOrder.isPending ? 0.6 : pressed ? 0.85 : 1 },
              styles.clickable,
            ]}
          >
            {cancelOrder.isPending ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <ThemedText style={styles.actionBtnText}>Batalkan Pesanan</ThemedText>
            )}
          </Pressable>
        </View>

        <OrderBreakdown order={order} />
      </>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <ScreenHeaderBar
        title="Selesaikan Pembayaran"
        icon={openedFromOrders ? 'back' : 'home'}
        onBack={openedFromOrders ? goBack : goHome}
        maxWidth={isDesktop ? 600 : '100%'}
      />
      <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: isDesktop ? 600 : '100%' }]}>
        {renderBody()}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { width: '100%', alignSelf: 'center', padding: 16, paddingBottom: 40, gap: 14 },
  center: { paddingVertical: 60, alignItems: 'center' },
  sectionCard: {
    width: '100%',
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  centerCard: { alignItems: 'center', padding: 24, gap: 10 },
  orderNumberCard: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  orderNumber: { fontSize: 15, fontWeight: '600', letterSpacing: 0.5 },
  qrCard: { alignItems: 'center', padding: 20, gap: 12 },
  title: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  amount: { fontSize: 30, lineHeight: 38, fontWeight: '800' },
  muted: { fontSize: 13, textAlign: 'center', flexShrink: 1 },
  timerPill: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: 999 },
  timerText: { fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  qrFrame: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 16,
    overflow: 'hidden',
  },
  qrBox: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: '#FFFFFF', // QR selalu di atas putih agar terbaca scanner (juga di dark mode)
    padding: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrImage: { width: '100%', height: '100%' },
  qrExpired: { opacity: 0.2 },
  qrisBand: { paddingVertical: 10, alignItems: 'center' },
  qrisBandText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', letterSpacing: 2 },
  actionBtn: {
    width: '100%',
    maxWidth: 380,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Bagikan & Simpan berdampingan; jarak bawah memisahkannya dari Batalkan Pesanan
  qrActions: { flexDirection: 'row', gap: 12, width: '100%', maxWidth: 380, marginBottom: 12 },
  qrActionBtn: {
    flex: 1,
    height: 34,
    borderRadius: 17,
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrActionText: { color: '#FFFFFF', fontSize: 13, lineHeight: 18, fontWeight: '600' },
  actionBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  waitingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, marginBottom: 8 },
  primaryBtn: {
    marginTop: 8,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 12,
    ...Platform.select({ web: { cursor: 'pointer' } as object }),
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  resultIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  resultIconText: { fontSize: 30, fontWeight: '800' },
  clickable: Platform.select({ web: { cursor: 'pointer' } as object, default: {} }) as object,
});
