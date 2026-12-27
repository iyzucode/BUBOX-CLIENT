import React, { useEffect, useRef } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useIsFocused, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';

import { CheckoutEmptyState } from '@/components/checkout/CheckoutEmptyState';
import { CheckoutHeader } from '@/components/checkout/CheckoutHeader';
import { CheckoutStickyFooter } from '@/components/checkout/CheckoutStickyFooter';
import { FulfillmentMethodCard } from '@/components/checkout/FulfillmentMethodCard';
import { OrderItemsSummaryCard } from '@/components/checkout/OrderItemsSummaryCard';
import { PaymentDetailCard } from '@/components/checkout/PaymentDetailCard';
import { PaymentMethodCard } from '@/components/checkout/PaymentMethodCard';
import { PromoCodeCard } from '@/components/checkout/PromoCodeCard';
import { useCheckoutPalette } from '@/components/checkout/checkoutPalette';
import { ADDRESSES_QUERY_KEY, useAddresses } from '@/features/biodata/useAddresses';
import { formatRupiah } from '@/features/order/orderStatus';
import { useCheckoutTotals } from '@/features/order/useCheckoutTotals';
import { ORDER_QUERY_KEYS, useCreateOrder } from '@/features/order/useOrders';
import { OUTLET_QUERY_KEYS } from '@/features/outlet/useOutlets';
import { useLeavePageWarning } from '@/hooks/use-leave-page-warning';
import { useScrollActivity } from '@/hooks/use-scroll-activity';
import { getApiErrorCode, getApiErrorMessage } from '@/services/apiError';
import type { CreateOrderRequest } from '@/types/order';
import { useAuthStore } from '@/store/useAuthStore';
import { useCartStore } from '@/store/useCartStore';
import { confirmAction, showAlert } from '@/utils/alert';

export default function CheckoutScreen() {
  const router = useRouter();
  const palette = useCheckoutPalette();

  const token = useAuthStore((s) => s.token);
  const selectedDateKeys = useCartStore((s) => s.selectedDateKeys);
  const getTotalItemsCount = useCartStore((s) => s.getTotalItemsCount);
  const totalItemsCount = getTotalItemsCount();
  const fulfillmentType = useCartStore((s) => s.fulfillmentType);
  const selectedAddressId = useCartStore((s) => s.selectedAddressId);
  const selectedOutletId = useCartStore((s) => s.selectedOutletId);
  const setSelectedOutletId = useCartStore((s) => s.setSelectedOutletId);
  const notes = useCartStore((s) => s.notes);
  const buildOrderDays = useCartStore((s) => s.buildOrderDays);
  const clearCart = useCartStore((s) => s.clearCart);
  const selectedVoucher = useCartStore((s) => s.selectedVoucher);
  const setSelectedVoucher = useCartStore((s) => s.setSelectedVoucher);
  const subtotal = useCartStore((s) => s.getSubtotal());
  const { grandTotal, paymentMethod } = useCheckoutTotals();

  const createOrder = useCreateOrder();
  const queryClient = useQueryClient();
  const { data: addresses } = useAddresses();
  const { isScrolling, onScroll } = useScrollActivity();

  const isCartEmpty = selectedDateKeys.length === 0 || totalItemsCount === 0;
  const isFocused = useIsFocused();
  // true setelah pesanan dibuat: keranjang dikosongkan saat berpindah layar, jangan dialihkan ke /order
  const orderPlacedRef = useRef(false);

  // Keranjang hanya ada di memori: setelah refresh / buka langsung URL /checkout isinya hilang
  useEffect(() => {
    if (isFocused && isCartEmpty && !orderPlacedRef.current) {
      router.replace('/order');
    }
  }, [isFocused, isCartEmpty, router]);

  useLeavePageWarning(isFocused && !isCartEmpty);

  const handlePay = async () => {
    if (!token) {
      showAlert('Masuk Dulu', 'Silakan masuk ke akun Anda untuk melanjutkan pembayaran.', { tone: 'warning' });
      router.push('/login');
      return;
    }

    if (fulfillmentType === 'DELIVERY' && !selectedAddressId) {
      showAlert('Alamat Belum Dipilih', 'Tambahkan atau pilih alamat pengantaran terlebih dahulu.', { tone: 'warning' });
      return;
    }

    if (
      fulfillmentType === 'DELIVERY' &&
      addresses?.find((a) => a.id === selectedAddressId)?.isDeliveryCovered === false
    ) {
      showAlert(
        'Di Luar Jangkauan',
        'Alamat ini belum terjangkau pengantaran kami. Pilih alamat lain atau ambil sendiri di outlet.',
        { tone: 'warning' }
      );
      return;
    }

    if (fulfillmentType === 'PICKUP' && !selectedOutletId) {
      showAlert('Outlet Belum Dipilih', 'Pilih outlet tempat mengambil pesanan, atau gunakan Pesan Antar.', { tone: 'warning' });
      return;
    }

    const days = buildOrderDays();
    if (days.length === 0) {
      showAlert('Keranjang Kosong', 'Belum ada menu yang dipilih.', { tone: 'warning' });
      return;
    }

    // Isi keranjang berubah setelah voucher dipilih: minimal pembelian tidak lagi terpenuhi
    let voucherCode = selectedVoucher?.code ?? null;
    if (selectedVoucher && subtotal < selectedVoucher.minSubtotal) {
      const proceed = await confirmAction(
        'Voucher Belum Memenuhi Syarat',
        `Voucher ${selectedVoucher.code} butuh minimal pembelian Rp ${selectedVoucher.minSubtotal.toLocaleString('id-ID')}. Lanjutkan tanpa voucher?`,
        { confirmText: 'Lanjut tanpa voucher', tone: 'info' }
      );
      if (!proceed) return;
      setSelectedVoucher(null);
      voucherCode = null;
    }

    placeOrder(
      {
        fulfillmentType,
        addressId: fulfillmentType === 'DELIVERY' ? selectedAddressId : null,
        outletId: fulfillmentType === 'PICKUP' ? selectedOutletId : null,
        notes: notes.trim() || null,
        days,
        voucherCode,
        paymentMethod,
      },
      // Total yang sedang dilihat customer; server menolak (PRICE_CHANGED) bila tarif berubah sejak itu
      grandTotal
    );
  };

  const placeOrder = (request: CreateOrderRequest, expectedGrandTotal: number) => {
    createOrder.mutate(
      { ...request, expectedGrandTotal },
      {
        onSuccess: (order) => {
          orderPlacedRef.current = true;
          clearCart();
          if (order.paymentMethod === 'CASH') {
            // COD: tidak ada QRIS yang harus dibayar, langsung ke rangkuman pesanan
            router.replace({ pathname: '/order-detail', params: { id: order.orderId, from: 'checkout' } });
            showAlert(
              'Pesanan Dikonfirmasi',
              `Siapkan uang tunai ${formatRupiah(order.grandTotal)} saat pesanan ${request.fulfillmentType === 'DELIVERY' ? 'diantar' : 'diambil'}.`,
              { tone: 'success' }
            );
            return;
          }
          router.replace({ pathname: '/payment', params: { id: order.orderId } });
        },
        onError: async (error) => {
          const code = getApiErrorCode(error);
          if (code === 'PRICE_CHANGED') {
            // Admin mengubah ongkir / biaya layanan / pajak sejak checkout dibuka. Pesanan belum dibuat:
            // muat ulang tarif agar rincian di layar menampilkan total terbaru, lalu customer menekan Bayar lagi.
            await queryClient.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.cutoff });
            showAlert('Maaf, Total Pesanan Berubah', 'Harap periksa kembali.', { tone: 'warning' });
            return;
          }
          if (code === 'VOUCHER_NOT_APPLICABLE' || code === 'VOUCHER_NOT_FOUND') {
            // Voucher berakhir / sudah dipakai sejak dipilih: lepas supaya pengguna bisa lanjut
            setSelectedVoucher(null);
            showAlert(
              'Voucher Tidak Bisa Dipakai',
              `${getApiErrorMessage(error, 'Voucher tidak bisa dipakai.')} Voucher dilepas dari pesanan, silakan cek totalnya lalu bayar lagi.`,
              { tone: 'warning' }
            );
            return;
          }
          if (code === 'OUTLET_UNAVAILABLE') {
            // Outlet dinonaktifkan sejak daftar dimuat: muat ulang & pilih ulang outlet
            setSelectedOutletId(null);
            queryClient.invalidateQueries({ queryKey: OUTLET_QUERY_KEYS.all });
            showAlert('Outlet Tidak Tersedia', getApiErrorMessage(error, 'Outlet yang dipilih sudah tidak tersedia.'), { tone: 'warning' });
            return;
          }
          if (code === 'DELIVERY_NOT_COVERED') {
            // Jangkauan berubah sejak daftar alamat dimuat: segarkan agar penandanya ikut tampil
            queryClient.invalidateQueries({ queryKey: ADDRESSES_QUERY_KEY });
            showAlert('Di Luar Jangkauan', getApiErrorMessage(error, 'Alamat ini di luar jangkauan pengantaran.'), { tone: 'warning' });
            return;
          }
          showAlert('Pesanan Gagal Dibuat', getApiErrorMessage(error, 'Terjadi kesalahan saat membuat pesanan.'), { tone: 'error' });
        },
      }
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: palette.pageBg }]}>
      {/* 1. Header with circular back button and title */}
      <CheckoutHeader />

      {/* 2. Scrollable Body Content */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        <View style={styles.mainContainer}>
          {isCartEmpty ? (
            <CheckoutEmptyState />
          ) : (
            <>
              {/* Card 1: Fulfillment Method (Pesan Antar vs Ambil Sendiri) */}
              <FulfillmentMethodCard />

              {/* Card 2: Pesananmu Summary (kelompokkan per Hari / Kategori) */}
              <OrderItemsSummaryCard />

              {/* Card 3: Metode Pembayaran (QRIS / COD) */}
              <PaymentMethodCard />

              {/* Card 4: Voucher (buka layar Pilih Voucher) */}
              <PromoCodeCard />

              {/* Card 5: Detail Pembayaran Breakdown */}
              <PaymentDetailCard />
            </>
          )}
        </View>
      </ScrollView>

      {/* 3. Sticky Bottom Footer: Bayar (QRIS) / Pesan (COD) */}
      {!isCartEmpty ? (
        <CheckoutStickyFooter
          onPayPress={handlePay}
          isSubmitting={createOrder.isPending}
          compact={isScrolling}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 110,
  },
  mainContainer: {
    width: '100%',
    alignSelf: 'center',
    gap: 16,
  },
});
