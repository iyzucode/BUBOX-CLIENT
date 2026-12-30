import React from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';

import { StatusBadge } from '@/components/order/StatusBadge';
import { StaffIcon, StaffIconName } from '@/components/staff/StaffIcons';
import { ThemedText } from '@/components/themed-text';
import { useThemeContext } from '@/context/ThemeContext';
import { formatTime, shortOrderNumber } from '@/features/order/adminBoardUtils';
import { formatRupiah, toneColors } from '@/features/order/orderStatus';
import { openExternal, whatsappUrl } from '@/features/outlet/outletUtils';
import { useTheme } from '@/hooks/use-theme';
import type { DailyOrderDay } from '@/types/order';

/** Rute ke alamat: titik peta bila ada, selain itu teks alamatnya. */
function directionsUrl(address: NonNullable<DailyOrderDay['address']>): string {
  const destination =
    address.latitude != null && address.longitude != null
      ? `${address.latitude},${address.longitude}`
      : [address.fullAddress, address.subdistrict, address.city, address.province].filter(Boolean).join(', ');
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}

interface StaffOrderCardProps {
  day: DailyOrderDay;
  /** Tombol langkah berikutnya; tanpa ini kartu hanya informasi. */
  action?: { label: string; onPress: () => void };
  busy: boolean;
  /** Ada langkah lain yang sedang disimpan: tombol dikunci supaya tidak terkirim dua kali. */
  disabled: boolean;
  /** Keterangan pengganti tombol, mis. "Menunggu dapur selesai". */
  hint?: string;
  /** Nama outlet, hanya bila petugas menjaga lebih dari satu. */
  outletName?: string;
}

/** Satu pesanan di layar driver / outlet: siapa, ke mana, isinya, uang yang ditagih, dan satu tombol langkah berikutnya. */
export const StaffOrderCard: React.FC<StaffOrderCardProps> = ({ day, action, busy, disabled, hint, outletName }) => {
  const theme = useTheme();
  const { isDark } = useThemeContext();
  const { address } = day;
  const phone = address?.phoneNumber ?? day.customerPhone ?? null;
  const cash = toneColors('warning', isDark);
  const paidCash = toneColors('success', isDark);
  const muted = { color: theme.textSecondary };
  const strong = { color: theme.text };
  const portions = day.items.reduce((sum, i) => sum + i.qty, 0);

  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={styles.top}>
        <View style={styles.flex}>
          <ThemedText style={[styles.name, strong]}>{address?.recipientName ?? day.customerName}</ThemedText>
          <ThemedText style={[styles.small, muted]}>
            {shortOrderNumber(day.orderNumber)} · {portions} porsi{outletName ? ` · ${outletName}` : ''}
          </ThemedText>
        </View>
        <StatusBadge kind="day" status={day.statusCode} size="sm" showIcon={false} />
      </View>

      {address ? (
        <View>
          <ThemedText style={[styles.body, strong]}>
            {address.fullAddress}, {address.subdistrict}, {address.city}
          </ThemedText>
          {address.notes ? <ThemedText style={[styles.small, muted]}>Patokan: {address.notes}</ThemedText> : null}
        </View>
      ) : null}

      <View style={[styles.items, { borderColor: theme.border }]}>
        {day.items.map((i) => (
          <View key={i.id ?? i.menuId} style={styles.itemRow}>
            <ThemedText style={[styles.body, styles.qty, strong]}>{i.qty}×</ThemedText>
            <ThemedText style={[styles.body, styles.flex, strong]}>{i.menuName}</ThemedText>
          </View>
        ))}
        {day.notes ? <ThemedText style={[styles.small, muted]}>Catatan: {day.notes}</ThemedText> : null}
      </View>

      {day.cashDue != null ? (
        <View style={[styles.cash, { backgroundColor: cash.bg }]}>
          <ThemedText style={[styles.small, { color: cash.text }]}>Tagih tunai (COD)</ThemedText>
          <ThemedText style={[styles.cashAmount, { color: cash.text }]}>{formatRupiah(day.cashDue)}</ThemedText>
        </View>
      ) : day.cashReceived != null ? (
        <View style={[styles.cash, { backgroundColor: paidCash.bg }]}>
          <ThemedText style={[styles.small, { color: paidCash.text }]}>Tunai diterima</ThemedText>
          <ThemedText style={[styles.cashAmount, { color: paidCash.text }]}>{formatRupiah(day.cashReceived)}</ThemedText>
        </View>
      ) : (
        <ThemedText style={[styles.small, { color: paidCash.text }]}>Sudah lunas, tidak perlu menagih</ThemedText>
      )}

      {address || phone ? (
        <View style={styles.contacts}>
          {address ? <ContactButton icon="map" label="Maps" onPress={() => openExternal(directionsUrl(address))} /> : null}
          {phone ? <ContactButton icon="whatsapp" label="WhatsApp" onPress={() => openExternal(whatsappUrl(phone))} /> : null}
          {phone ? <ContactButton icon="phone" label="Telepon" onPress={() => openExternal(`tel:${phone.replace(/[^\d+]/g, '')}`)} /> : null}
        </View>
      ) : null}

      {action ? (
        <Pressable
          onPress={action.onPress}
          disabled={disabled}
          style={({ pressed }) => [styles.action, clickable, { backgroundColor: theme.primary, opacity: disabled && !busy ? 0.5 : pressed ? 0.85 : 1 }]}
          accessibilityRole="button"
          accessibilityLabel={`${action.label} ${shortOrderNumber(day.orderNumber)}`}
        >
          {busy ? <ActivityIndicator color={theme.onPrimary} /> : <ThemedText style={[styles.actionText, { color: theme.onPrimary }]}>{action.label}</ThemedText>}
        </Pressable>
      ) : hint ? (
        <ThemedText style={[styles.small, styles.center, muted]}>{hint}</ThemedText>
      ) : null}
    </View>
  );
};

const ContactButton: React.FC<{ icon: StaffIconName; label: string; onPress: () => void }> = ({ icon, label, onPress }) => {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.contact, clickable, { borderColor: theme.border, opacity: pressed ? 0.7 : 1 }]}
      accessibilityRole="link"
      accessibilityLabel={label}
    >
      <StaffIcon name={icon} color={theme.secondary} size={18} />
      <ThemedText style={[styles.contactText, { color: theme.secondary }]} numberOfLines={1}>{label}</ThemedText>
    </Pressable>
  );
};

/** Pesanan yang sudah selesai: satu baris saja supaya yang masih berjalan tetap mudah dicari. */
export const StaffDoneRow: React.FC<{ day: DailyOrderDay }> = ({ day }) => {
  const theme = useTheme();
  const { isDark } = useThemeContext();
  return (
    <View style={[styles.done, { borderBottomColor: theme.border }]}>
      <StaffIcon name="check" color={toneColors('success', isDark).text} size={18} />
      <View style={styles.flex}>
        <ThemedText style={[styles.body, styles.bold, { color: theme.text }]} numberOfLines={1}>
          {day.address?.recipientName ?? day.customerName}
        </ThemedText>
        <ThemedText style={[styles.small, { color: theme.textSecondary }]}>
          {shortOrderNumber(day.orderNumber)} · pukul {formatTime(day.statusChangedAt)}
        </ThemedText>
      </View>
      {day.cashReceived != null ? (
        <ThemedText style={[styles.small, styles.bold, { color: theme.text }]}>{formatRupiah(day.cashReceived)}</ThemedText>
      ) : null}
    </View>
  );
};

interface StaffSectionProps {
  title: string;
  count: number;
  /** Tombol untuk semua pesanan di bagian ini (hanya tampil bila lebih dari satu). */
  bulk?: { label: string; onPress: () => void; busy: boolean; disabled: boolean };
  children: React.ReactNode;
}

export const StaffSection: React.FC<StaffSectionProps> = ({ title, count, bulk, children }) => {
  const theme = useTheme();
  if (count === 0) return null;
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <ThemedText style={[styles.sectionTitle, styles.flex, { color: theme.text }]} accessibilityRole="header">
          {title} ({count})
        </ThemedText>
        {bulk && count > 1 ? (
          <Pressable
            onPress={bulk.onPress}
            disabled={bulk.disabled}
            style={({ pressed }) => [styles.bulk, clickable, { borderColor: theme.primary, opacity: bulk.disabled || pressed ? 0.6 : 1 }]}
            accessibilityRole="button"
          >
            {bulk.busy ? <ActivityIndicator size="small" color={theme.primary} /> : <ThemedText style={[styles.bulkText, { color: theme.primary }]}>{bulk.label}</ThemedText>}
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
};

/** Pembungkus daftar baris selesai. */
export const StaffDoneList: React.FC<{ days: DailyOrderDay[] }> = ({ days }) => {
  const theme = useTheme();
  return (
    <View style={[styles.doneCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
      {days.map((d) => (
        <StaffDoneRow key={d.orderDayId} day={d} />
      ))}
    </View>
  );
};

const clickable = Platform.select({ web: { cursor: 'pointer' } as object, default: {} }) as object;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  center: { textAlign: 'center' },
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 12 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  name: { fontSize: 17, lineHeight: 23, fontWeight: '700' },
  body: { fontSize: 14, lineHeight: 20 },
  small: { fontSize: 13, lineHeight: 18 },
  items: { borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: 10, gap: 4 },
  itemRow: { flexDirection: 'row', gap: 8 },
  qty: { minWidth: 26, fontWeight: '700' },
  cash: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  cashAmount: { fontSize: 18, lineHeight: 24, fontWeight: '800' },
  contacts: { flexDirection: 'row', gap: 8 },
  contact: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderRadius: 12, paddingHorizontal: 6 },
  contactText: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  action: { minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  actionText: { fontSize: 16, lineHeight: 22, fontWeight: '700' },
  section: { gap: 10, marginTop: 4 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  sectionTitle: { fontSize: 15, lineHeight: 21, fontWeight: '700' },
  bulk: { minHeight: 44, minWidth: 110, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  bulkText: { fontSize: 14, lineHeight: 20, fontWeight: '700' },
  doneCard: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 14 },
  done: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
});
