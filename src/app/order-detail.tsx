import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { groupByCategory, groupByDay } from '@/components/order/OrderBreakdown';
import { StatusBadge } from '@/components/order/StatusBadge';
import { ScreenHeaderBar } from '@/components/ui/ScreenHeaderBar';
import { Brand } from '@/constants/theme';
import { useThemeContext } from '@/context/ThemeContext';
import { formatPercent, serviceFeeLabel } from '@/features/order/orderCharges';
import {
  DAY_STATUS_META,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABEL,
  cashDueOf,
  formatDateTime,
  formatLongDate,
  formatLongDateTime,
  formatShortDate,
  toneColors,
} from '@/features/order/orderStatus';
import { saveOrderReceipt } from '@/features/order/orderReceipt';
import { useOrderDetail } from '@/features/order/useOrders';
import { openExternal, outletMapsUrl } from '@/features/outlet/outletUtils';
import { useCustomerLayout } from '@/hooks/use-customer-layout';
import { useAuthStore } from '@/store/useAuthStore';
import { OrderDayStatusCode, OrderDetail, OrderStatusCode } from '@/types/order';

/** Nominal tanpa "Rp" (gaya Rangkuman Transaksi): 139567 → "139.567". */
const formatAmount = (value: number) => Math.round(value).toLocaleString('id-ID');

const statusLabel = (scope: 'ORDER' | 'DAY', code: string) =>
  scope === 'ORDER'
    ? ORDER_STATUS_META[code as OrderStatusCode]?.label ?? code
    : DAY_STATUS_META[code as OrderDayStatusCode]?.label ?? code;

interface TimelineEntry {
  key: string;
  label: string;
  reason: string | null;
  createdAt: string;
  /** Tanggal kirim (yyyy-MM-dd) untuk entri per hari yang dikelompokkan; kosong untuk entri pesanan. */
  dates: string[];
}

/**
 * Riwayat terbaru di atas. Perubahan status per hari yang beruntun dengan status, alasan,
 * dan menit yang sama (mis. 7 hari dibatalkan karena QRIS kedaluwarsa) digabung jadi satu entri.
 */
function buildTimeline(order: OrderDetail): TimelineEntry[] {
  const dayDateById = new Map(order.days.map((d) => [d.id, d.deliveryDate]));
  const entries: (TimelineEntry & { groupKey: string | null })[] = [];

  [...order.histories].reverse().forEach((h, index) => {
    const date = h.scope === 'DAY' ? dayDateById.get(h.entityId) : undefined;
    const groupKey = date ? `${h.toCode}|${h.reason ?? ''}|${h.createdAt.slice(0, 16)}` : null;
    const last = entries[entries.length - 1];

    if (groupKey && last?.groupKey === groupKey) {
      last.dates.push(date!);
      return;
    }

    entries.push({
      key: `${h.entityId}-${h.createdAt}-${index}`,
      groupKey,
      label: statusLabel(h.scope, h.toCode),
      reason: h.reason,
      createdAt: h.createdAt,
      dates: date ? [date] : [],
    });
  });

  return entries.map(({ groupKey: _groupKey, dates, ...entry }) => ({ ...entry, dates: [...dates].sort() }));
}

/** Satu baris riwayat. Entri beberapa hari bisa dibuka untuk melihat tanggalnya. */
const HistoryEntry: React.FC<{ entry: TimelineEntry; isLatest: boolean; isLast: boolean }> = ({
  entry,
  isLatest,
  isLast,
}) => {
  const { theme, isDark } = useThemeContext();
  const [isOpen, setIsOpen] = useState(false);
  const isGroup = entry.dates.length > 1;
  const railColor = isDark ? '#3F3F46' : '#E4E4E7';

  const title =
    entry.dates.length === 1
      ? `${formatLongDate(entry.dates[0])} · ${entry.label}`
      : isGroup
        ? `${entry.label} · ${entry.dates.length} hari`
        : entry.label;

  const content = (
    <>
      {/* Rel kiri: titik + garis ke titik berikutnya */}
      <View style={styles.rail}>
        <View style={[styles.dot, { backgroundColor: isLatest ? Brand.orange : railColor }]} />
        {!isLast ? <View style={[styles.railLine, { backgroundColor: railColor }]} /> : null}
      </View>
      <View style={styles.flex1}>
        <View style={styles.entryTitleRow}>
          <ThemedText style={[styles.small, styles.flexShrink, { color: theme.text }]}>{title}</ThemedText>
          {isGroup ? (
            <View style={{ transform: [{ rotate: isOpen ? '180deg' : '0deg' }] }}>
              {Platform.OS === 'web' ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={theme.textSecondary}
                  strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              ) : (
                <ThemedText style={[styles.tiny, { color: theme.textSecondary }]}>▾</ThemedText>
              )}
            </View>
          ) : null}
        </View>
        {entry.reason ? (
          <ThemedText style={[styles.tiny, { color: theme.textSecondary }]}>{entry.reason}</ThemedText>
        ) : null}
        {isGroup && isOpen ? (
          <View style={styles.entryDates}>
            {entry.dates.map((date) => (
              <ThemedText key={date} style={[styles.tiny, { color: theme.text }]}>
                • {formatLongDate(date)}
              </ThemedText>
            ))}
          </View>
        ) : null}
      </View>
      <ThemedText style={[styles.tiny, { color: theme.textSecondary }]}>{formatDateTime(entry.createdAt)}</ThemedText>
    </>
  );

  return isGroup ? (
    <Pressable
      onPress={() => setIsOpen((v) => !v)}
      accessibilityRole="button"
      accessibilityState={{ expanded: isOpen }}
      style={[styles.timelineRow, styles.clickable]}
    >
      {content}
    </Pressable>
  ) : (
    <View style={styles.timelineRow}>{content}</View>
  );
};

/** Ikon metode pemesanan di lingkaran: skuter (Pesan Antar) atau toko (Ambil Sendiri). */
const FulfillmentIcon: React.FC<{ type: OrderDetail['fulfillmentType']; color: string }> = ({ type, color }) => {
  if (Platform.OS !== 'web') {
    return <ThemedText style={styles.fulfillmentEmoji}>{type === 'DELIVERY' ? '🛵' : '🏪'}</ThemedText>;
  }
  return type === 'DELIVERY' ? (
    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.4"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="6.5" y="4.5" width="5" height="4" rx="0.6" />
      <path d="M5.5 8.5h7v3h-7z" />
      <path d="M15 5.5h1.8l2.7 9" />
      <path d="M4 14.5h11.5l1.5-2.5" />
      <circle cx="6.5" cy="17" r="2" />
      <circle cx="18" cy="17" r="2" />
      <path d="M8.5 17h7.5" />
      <path d="M1.5 9.5h2.5M1 12h2" />
    </svg>
  ) : (
    <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.4"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3.5 9.5 5 4.5h14l1.5 5" />
      <path d="M3.5 9.5a2.2 2.2 0 0 0 4.25.8 2.2 2.2 0 0 0 4.25 0 2.2 2.2 0 0 0 4.25 0 2.2 2.2 0 0 0 4.25-.8" />
      <path d="M5 12v7.5h14V12" />
      <path d="M10 19.5v-4h4v4" />
    </svg>
  );
};

/** Penanda lokasi: cincin oranye dengan titik di tengah. */
const LocationMarker: React.FC = () => (
  <View style={styles.markerRing}>
    <View style={styles.markerDot} />
  </View>
);

type GroupMode = 'day' | 'category';

const MODES: { value: GroupMode; label: string }[] = [
  { value: 'day', label: 'Hari' },
  { value: 'category', label: 'Kategori' },
];

/** Baris "label ...... nilai" di Detail pembayaran, dengan keterangan opsional di bawah label. */
const PayLine: React.FC<{ label: string; value: string; note?: string | null; valueColor?: string }> = ({
  label,
  value,
  note,
  valueColor,
}) => {
  const { theme } = useThemeContext();
  return (
    <View style={styles.payLine}>
      <View style={styles.flexShrink}>
        <ThemedText style={[styles.payText, { color: theme.text }]}>{label}</ThemedText>
        {note ? <ThemedText style={[styles.subNote, { color: theme.textSecondary }]}>{note}</ThemedText> : null}
      </View>
      <ThemedText style={[styles.payText, styles.amount, { color: valueColor ?? theme.text }]}>{value}</ThemedText>
    </View>
  );
};

/** Rangkuman Transaksi: info pesanan, pengantaran, pembelian per hari/kategori, pembayaran & riwayat status. */
export default function OrderDetailScreen() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useThemeContext();
  const { width } = useCustomerLayout();
  const isDesktop = width > 768;
  const contentWidth = isDesktop ? 600 : '100%';
  const token = useAuthStore((s) => s.token);
  const { data: order, isPending, isError, refetch } = useOrderDetail(id);
  const [mode, setMode] = useState<GroupMode>('day');
  const [isSaving, setIsSaving] = useState(false);

  const sectionBg = isDark ? '#18181B' : '#FFFFFF';
  const iconCircleBg = isDark ? '#27272A' : '#FDEEEA';
  const segmentActiveBg = Brand.orange;
  const footerBtnBg = Brand.orange;
  const section = [styles.section, { backgroundColor: sectionBg, borderBottomColor: theme.border }];
  // Dari checkout COD: layar sebelumnya adalah keranjang yang sudah kosong, jadi kembali ke daftar pesanan
  const goBack = () => (from !== 'checkout' && router.canGoBack() ? router.back() : router.replace('/orders'));

  const groups = useMemo(
    () => (order ? (mode === 'day' ? groupByDay(order, formatAmount) : groupByCategory(order, formatAmount)) : []),
    [order, mode]
  );

  const renderMessage = (message: string, actionLabel: string, onPress: () => void) => (
    <View style={[styles.messageCard, { backgroundColor: sectionBg, borderColor: theme.border }]}>
      <ThemedText style={[styles.small, { color: theme.textSecondary }]}>{message}</ThemedText>
      <Pressable onPress={onPress} style={[styles.messageBtn, styles.clickable, { backgroundColor: footerBtnBg }]}>
        <ThemedText style={styles.footerBtnText}>{actionLabel}</ThemedText>
      </Pressable>
    </View>
  );

  const renderBody = () => {
    // Web output "static": render server belum punya token. Server & render awal client sama-sama
    // menampilkan spinner, jadi tidak berkedip "Pesanan tidak ditemukan" sebelum data dimuat.
    const isServer = typeof window === 'undefined';
    if (!isServer && !token) {
      return renderMessage('Masuk untuk melihat pesanan', 'Masuk', () => router.push('/login'));
    }

    if (isPending && id) {
      return (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      );
    }

    if (isError || !order) {
      return renderMessage('Pesanan tidak ditemukan', 'Coba Lagi', () => refetch());
    }

    const timeline = buildTimeline(order);
    const isDelivery = order.fulfillmentType === 'DELIVERY';
    const placeName = isDelivery ? order.zoneName : order.outlet?.name;
    const readyDates = order.days.filter((d) => d.statusCode === 'AT_OUTLET').map((d) => formatShortDate(d.deliveryDate));

    return (
      <>
        {/* Waktu pesan, nomor pesanan & status */}
        <View style={section}>
          <View style={styles.rowBetween}>
            <View style={styles.flexShrink}>
              <ThemedText style={[styles.small, { color: theme.textSecondary }]}>
                {formatLongDateTime(order.createdAt)}
              </ThemedText>
              <ThemedText style={[styles.orderNumber, { color: theme.text }]} selectable>
                {order.orderNumber}
              </ThemedText>
            </View>
            <StatusBadge kind="order" status={order.statusCode} showIcon={false} />
          </View>
        </View>

        {/* Metode pemesanan & zona / outlet */}
        <View style={[section, styles.fulfillmentRow]}>
          <View style={[styles.iconCircle, { backgroundColor: iconCircleBg }]}>
            <FulfillmentIcon type={order.fulfillmentType} color={isDark ? '#F4F4F5' : Brand.navy} />
          </View>
          <View style={styles.flexShrink}>
            <ThemedText style={[styles.overline, { color: theme.textSecondary }]}>
              {isDelivery ? 'PESAN ANTAR' : 'AMBIL SENDIRI'}
            </ThemedText>
            <ThemedText style={[styles.placeName, { color: theme.text }]} numberOfLines={2}>
              {placeName ? (isDelivery ? `ZONA ${placeName.toUpperCase()}` : placeName) : '-'}
            </ThemedText>
            {readyDates.length > 0 ? (
              <ThemedText style={[styles.small, { color: toneColors('success', isDark).text }]}>
                Pesanan {readyDates.join(' dan ')} sudah siap diambil
              </ThemedText>
            ) : null}
          </View>
        </View>

        {/* Judul Detail Pesanan */}
        <View style={[section, styles.headingSection]}>
          <ThemedText style={[styles.heading, { color: theme.text }]}>Detail Pesanan</ThemedText>
        </View>

        {/* Detail pengantaran / pengambilan */}
        <View style={section}>
          <ThemedText style={[styles.subheading, { color: theme.textSecondary }]}>
            {isDelivery ? 'Detail pengantaran' : 'Detail pengambilan'}
          </ThemedText>
          <View style={styles.addressRow}>
            <LocationMarker />
            <View style={styles.flex1}>
              <ThemedText style={[styles.tiny, { color: theme.textSecondary }]}>
                {isDelivery ? 'Alamat pengantaran' : 'Alamat outlet'}
              </ThemedText>
              {order.address ? (
                <>
                  <ThemedText style={[styles.body, { color: theme.text }]}>
                    {order.address.fullAddress}, {order.address.subdistrict}, {order.address.city}
                  </ThemedText>
                  <ThemedText style={[styles.small, { color: theme.textSecondary }]}>
                    {order.address.recipientName} · {order.address.phoneNumber}
                  </ThemedText>
                </>
              ) : null}
              {order.outlet ? (
                <>
                  <ThemedText style={[styles.body, { color: theme.text }]}>
                    {order.outlet.fullAddress}, {order.outlet.wilayahPath}
                  </ThemedText>
                  {order.outlet.pickupHours ? (
                    <ThemedText style={[styles.small, { color: theme.textSecondary }]}>
                      Jam ambil: {order.outlet.pickupHours}
                    </ThemedText>
                  ) : null}
                  {order.outlet.whatsappNumber ? (
                    <ThemedText style={[styles.small, { color: theme.textSecondary }]} selectable>
                      {order.outlet.whatsappNumber}
                    </ThemedText>
                  ) : null}
                  {outletMapsUrl(order.outlet) ? (
                    <Pressable onPress={() => openExternal(outletMapsUrl(order.outlet!))} accessibilityRole="link" style={styles.clickable}>
                      <ThemedText style={[styles.small, styles.outletLink]}>Lihat di peta</ThemedText>
                    </Pressable>
                  ) : null}
                </>
              ) : null}
              {!order.address && !order.outlet ? (
                <ThemedText style={[styles.body, { color: theme.text }]}>-</ThemedText>
              ) : null}
            </View>
          </View>
          {order.notes ? (
            <ThemedText style={[styles.small, { color: theme.textSecondary }]}>Catatan: {order.notes}</ThemedText>
          ) : null}
        </View>

        {/* Detail pembelian: per hari / per kategori */}
        <View style={section}>
          <View style={styles.rowBetween}>
            <ThemedText style={[styles.subheading, { color: theme.textSecondary }]}>Detail pembelian</ThemedText>
            <View style={[styles.segment, { borderColor: theme.border }]} accessibilityRole="tablist">
              {MODES.map((m, index) => {
                const active = mode === m.value;
                return (
                  <Pressable
                    key={m.value}
                    onPress={() => setMode(m.value)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    style={[
                      styles.segmentBtn,
                      styles.clickable,
                      index > 0 && { borderLeftWidth: 1, borderLeftColor: theme.border },
                      active && { backgroundColor: segmentActiveBg },
                    ]}
                  >
                    <ThemedText style={[styles.segmentText, { color: active ? '#FFFFFF' : theme.textSecondary }]}>
                      {m.label}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {groups.map((group, index) => (
            <View
              key={group.key}
              style={[styles.group, index > 0 && [styles.groupDivider, { borderTopColor: theme.border }]]}>
              <ThemedText style={[styles.groupTitle, { color: theme.text }]}>{group.title}</ThemedText>
              {group.rows.map((row) => (
                <View key={row.key} style={styles.payLine}>
                  <View style={styles.flexShrink}>
                    <ThemedText style={[styles.payText, { color: theme.text }]}>{row.menuName}</ThemedText>
                    <ThemedText style={[styles.subNote, { color: theme.textSecondary }]}>{row.subtitle}</ThemedText>
                  </View>
                  <ThemedText style={[styles.payText, styles.amount, { color: theme.text }]}>
                    {formatAmount(row.total)}
                  </ThemedText>
                </View>
              ))}
              {group.note ? <ThemedText style={[styles.tiny, { color: theme.danger }]}>{group.note}</ThemedText> : null}
            </View>
          ))}
        </View>

        {/* Detail pembayaran */}
        <View style={section}>
          <ThemedText style={[styles.subheading, { color: theme.textSecondary }]}>Detail pembayaran</ThemedText>
          <View style={styles.payList}>
            <PayLine label="Sub total" value={formatAmount(order.subtotal)} />
            {order.discountAmount > 0 ? (
              <PayLine
                label={order.voucherCode ? `Diskon (${order.voucherCode})` : 'Diskon'}
                value={`-${formatAmount(order.discountAmount)}`}
                valueColor={Brand.orange}
              />
            ) : null}
            <PayLine
              label={isDelivery ? 'Biaya pengantaran' : 'Biaya ambil sendiri'}
              note={order.deliveryFeeNote}
              value={order.deliveryFee > 0 ? formatAmount(order.deliveryFee) : 'Gratis'}
            />
            <PayLine label={serviceFeeLabel(order.serviceFeePercent, 'Biaya layanan')} value={formatAmount(order.serviceFee)} />
            <PayLine label={`Pajak (${formatPercent(order.taxPercent)})`} value={formatAmount(order.taxAmount)} />
            <PayLine
              label="Metode pembayaran"
              note={
                order.paidAt
                  ? `Dibayar ${formatLongDateTime(order.paidAt)}`
                  : cashDueOf(order) != null
                    ? `Bayar tunai saat pesanan ${isDelivery ? 'diantar' : 'diambil'}`
                    : null
              }
              value={PAYMENT_METHOD_LABEL[order.paymentMethod]}
            />
          </View>
          <View style={[styles.dashed, { borderTopColor: theme.textSecondary }]} />
          <View style={styles.payLine}>
            <ThemedText style={[styles.totalText, { color: Brand.orange }]}>Total pembayaran</ThemedText>
            <ThemedText style={[styles.totalText, styles.amount, { color: Brand.orange }]}>
              {formatAmount(order.grandTotal)}
            </ThemedText>
          </View>
        </View>

        {/* Riwayat status */}
        {timeline.length > 0 ? (
          <View style={section}>
            <ThemedText style={[styles.subheading, { color: theme.textSecondary }]}>Riwayat status</ThemedText>
            <View style={styles.timeline}>
              {timeline.map((entry, index) => (
                <HistoryEntry
                  key={entry.key}
                  entry={entry}
                  isLatest={index === 0}
                  isLast={index === timeline.length - 1}
                />
              ))}
            </View>
          </View>
        ) : null}
      </>
    );
  };

  const awaitingPayment = order?.statusCode === 'AWAITING_PAYMENT';
  // Simpan bukti hanya untuk pesanan yang sudah dibayar; selain itu (gagal bayar, kedaluwarsa, batal sebelum bayar) tanpa footer
  const isPaid = !!order?.paidAt;

  const handleSaveReceipt = async () => {
    if (!order || isSaving) return;
    setIsSaving(true);
    try {
      await saveOrderReceipt(order);
    } catch (error) {
      const message = (error as Error)?.message || 'Gagal menyimpan bukti.';
      if (Platform.OS === 'web') window.alert(message);
      else Alert.alert('Simpan bukti pembayaran', message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <ScreenHeaderBar title="Rangkuman Transaksi" onBack={goBack} maxWidth={contentWidth} />
      <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: contentWidth, backgroundColor: order ? sectionBg : undefined }]}>{renderBody()}</ScrollView>

      {order && (awaitingPayment || isPaid) ? (
        <View style={[styles.footer, { backgroundColor: sectionBg, borderTopColor: theme.border, paddingBottom: 8 + insets.bottom }]}>
          <View style={[styles.footerInner, { maxWidth: contentWidth }]}>
            {awaitingPayment ? (
              <Pressable
                onPress={() => router.push({ pathname: '/payment', params: { id: order.id, from: 'orders' } })}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.footerBtn,
                  styles.clickable,
                  { backgroundColor: footerBtnBg, opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <ThemedText style={styles.footerBtnText}>Bayar Sekarang</ThemedText>
              </Pressable>
            ) : (
              // Bukti pembayaran (JPG) untuk pesanan yang sudah dibayar
              <Pressable
                onPress={handleSaveReceipt}
                disabled={isSaving}
                accessibilityRole="button"
                accessibilityState={{ disabled: isSaving, busy: isSaving }}
                style={({ pressed }) => [
                  styles.footerBtn,
                  styles.clickable,
                  { backgroundColor: footerBtnBg, opacity: isSaving ? 0.7 : pressed ? 0.85 : 1 },
                ]}
              >
                {isSaving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <ThemedText style={styles.footerBtnText}>Simpan bukti pembayaran</ThemedText>
                )}
              </Pressable>
            )}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { width: '100%', alignSelf: 'center', flexGrow: 1 },
  center: { paddingVertical: 60, alignItems: 'center' },
  messageCard: {
    margin: 16,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 24,
  },
  messageBtn: { width: '100%', height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  section: {
    width: '100%',
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderBottomWidth: 1,
    gap: 10,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  orderNumber: { fontSize: 18, lineHeight: 26, fontWeight: '500', letterSpacing: 0.3, marginTop: 2 },
  fulfillmentRow: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  iconCircle: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
  fulfillmentEmoji: { fontSize: 32, lineHeight: 38 },
  overline: { fontSize: 11, fontWeight: '500', letterSpacing: 0.4 },
  placeName: { fontSize: 20, lineHeight: 26, fontWeight: '500', marginTop: 2 },
  headingSection: { paddingVertical: 14 },
  heading: { fontSize: 16, fontWeight: '700' },
  subheading: { fontSize: 13, fontWeight: '600' },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  markerRing: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: Brand.orange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: Brand.orange },
  outletLink: { color: Brand.orange, fontWeight: '700', marginTop: 2 },
  segment: { flexDirection: 'row', borderWidth: 1, borderRadius: 999, overflow: 'hidden' },
  segmentBtn: { paddingHorizontal: 12, paddingVertical: 5 },
  segmentText: { fontSize: 12, fontWeight: '600' },
  group: { gap: 8, marginTop: 4 },
  groupDivider: { borderTopWidth: 1, paddingTop: 12, marginTop: 6 },
  groupTitle: { fontSize: 13, fontWeight: '700', flexShrink: 1 },
  payList: { gap: 8 },
  payLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  payText: { fontSize: 13, lineHeight: 18 },
  subNote: { fontSize: 12, lineHeight: 16, paddingLeft: 8 },
  amount: { fontVariant: ['tabular-nums'], textAlign: 'right' },
  dashed: { borderTopWidth: 1, borderStyle: 'dashed', marginVertical: 2 },
  totalText: { fontSize: 13, lineHeight: 18, fontWeight: '700' },
  body: { fontSize: 14, lineHeight: 20 },
  small: { fontSize: 13 },
  tiny: { fontSize: 11 },
  flex1: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  timeline: { gap: 8 },
  timelineRow: { flexDirection: 'row', alignItems: 'stretch', gap: 10 },
  rail: { width: 10, alignItems: 'center' },
  // Garis menembus jarak antar-baris (gap 8) sampai 3px sebelum titik berikutnya (marginTop 5).
  railLine: { flex: 1, width: 2, borderRadius: 1, marginTop: 3, marginBottom: -10 },
  entryTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  entryDates: { marginTop: 4, gap: 2 },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
  footer: { width: '100%', borderTopWidth: 1, paddingTop: 8, paddingHorizontal: 20 },
  footerInner: { width: '100%', alignSelf: 'center' },
  footerBtn: { width: '100%', height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  footerBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  clickable: Platform.select({ web: { cursor: 'pointer' } as object, default: {} }) as object,
});
