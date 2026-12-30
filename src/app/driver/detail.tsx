import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StatusBadge } from '@/components/order/StatusBadge';
import { StaffCash } from '@/components/staff/StaffCash';
import { StaffContact, StaffLinkButton } from '@/components/staff/StaffContact';
import { StaffBody, StaffEmpty } from '@/components/staff/StaffScreen';
import { ThemedText } from '@/components/themed-text';
import { ScreenHeaderBar } from '@/components/ui/ScreenHeaderBar';
import { Brand } from '@/constants/theme';
import { formatTime, shortOrderNumber } from '@/features/order/adminBoardUtils';
import { toDateKey } from '@/features/order/dateUtils';
import { formatLongDate } from '@/features/order/orderStatus';
import { useMyDeliveries } from '@/features/order/useMyDeliveries';
import { staffLoadError, useStaffSteps } from '@/features/order/useStaffSteps';
import { openExternal } from '@/features/outlet/outletUtils';
import { useTheme } from '@/hooks/use-theme';
import type { AddressSnapshot, DailyOrderDay } from '@/types/order';

/** Rute ke alamat: titik peta bila ada, selain itu teks alamatnya. */
function directionsUrl(address: AddressSnapshot): string {
  const destination =
    address.latitude != null && address.longitude != null
      ? `${address.latitude},${address.longitude}`
      : [address.fullAddress, address.subdistrict, address.city, address.province].filter(Boolean).join(', ');
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** Detail satu kiriman: penerima, alamat, tagihan, isi pesanan, dan satu tombol langkah berikutnya. */
export default function DriverDetailScreen() {
  const theme = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; date?: string }>();
  const date = params.date && DATE_KEY.test(params.date) ? params.date : toDateKey(new Date());
  const { days, isPending, isFetching, error, refetch } = useMyDeliveries(date);
  const day = days.find((d) => d.orderDayId === params.id);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/driver'));

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <ScreenHeaderBar title="Detail Kiriman" onBack={goBack} color={Brand.orange} />
      <StaffBody
        isLoading={isPending}
        isRefreshing={isFetching && !isPending}
        onRefresh={refetch}
        error={staffLoadError(error, 'Gagal memuat kiriman.')}
      >
        {day ? (
          <DeliveryDetail day={day} date={date} />
        ) : (
          <StaffEmpty title="Kiriman tidak ditemukan" message="Kiriman ini mungkin dibatalkan atau dipindahkan ke driver lain." />
        )}
      </StaffBody>
      {day && !error ? <StepBar day={day} onFinished={goBack} /> : null}
    </View>
  );
}

const DeliveryDetail: React.FC<{ day: DailyOrderDay; date: string }> = ({ day, date }) => {
  const theme = useTheme();
  const { address } = day;
  const phone = address?.phoneNumber ?? day.customerPhone ?? null;
  const portions = day.items.reduce((sum, i) => sum + i.qty, 0);
  const strong = { color: theme.text };
  const muted = { color: theme.textSecondary };

  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={styles.section}>
        <View style={styles.top}>
          <View style={styles.flex}>
            <ThemedText style={[styles.name, strong]}>{address?.recipientName ?? day.customerName}</ThemedText>
            <ThemedText style={[styles.small, muted]}>{shortOrderNumber(day.orderNumber)} · {formatLongDate(date)}</ThemedText>
          </View>
          <StatusBadge kind="day" status={day.statusCode} size="sm" showIcon={false} />
        </View>
        {phone ? <StaffContact phone={phone} /> : null}
      </View>

      {address ? (
        <Section title="Alamat">
          <View>
            <ThemedText style={[styles.body, strong]}>{address.fullAddress}</ThemedText>
            <ThemedText style={[styles.body, muted]}>
              {[address.subdistrict, address.city, address.postalCode].filter(Boolean).join(', ')}
            </ThemedText>
            {address.notes ? <ThemedText style={[styles.body, strong]}>Patokan: {address.notes}</ThemedText> : null}
          </View>
          <View style={styles.row}>
            <StaffLinkButton icon="map" label="Buka rute di Maps" onPress={() => openExternal(directionsUrl(address))} />
          </View>
        </Section>
      ) : null}

      <Section title="Pembayaran">
        <StaffCash day={day} />
      </Section>

      <Section title={`Isi pesanan (${portions} porsi)`}>
        <View style={styles.items}>
          {day.items.map((i) => (
            <View key={i.id ?? i.menuId} style={styles.row}>
              <ThemedText style={[styles.body, styles.qty, strong]}>{i.qty}×</ThemedText>
              <ThemedText style={[styles.body, styles.flex, strong]}>{i.menuName}</ThemedText>
            </View>
          ))}
        </View>
        {day.notes ? <ThemedText style={[styles.body, muted]}>Catatan: {day.notes}</ThemedText> : null}
      </Section>
    </View>
  );
};

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  const theme = useTheme();
  return (
    <View style={[styles.section, styles.divided, { borderTopColor: theme.border }]}>
      <ThemedText style={[styles.small, { color: theme.textSecondary }]} accessibilityRole="header">{title}</ThemedText>
      {children}
    </View>
  );
};

/** Bilah bawah: tombol langkah berikutnya, atau keterangan bila tidak ada yang bisa dilakukan. */
const StepBar: React.FC<{ day: DailyOrderDay; onFinished: () => void }> = ({ day, onFinished }) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const steps = useStaffSteps();

  const action =
    day.statusCode === 'READY'
      ? { label: 'Berangkat', onPress: () => steps.advance(day, 'OUT_FOR_DELIVERY') }
      : day.statusCode === 'OUT_FOR_DELIVERY'
        ? { label: 'Terkirim', onPress: () => steps.finish(day, 'DELIVERED', onFinished) }
        : null;
  const hint =
    day.statusCode === 'DELIVERED'
      ? `Terkirim pukul ${formatTime(day.statusChangedAt)}`
      : day.statusCode === 'CONFIRMED' || day.statusCode === 'PREPARING'
        ? 'Tombol berangkat muncul setelah dapur selesai'
        : null;
  if (!action && !hint) return null;

  return (
    <View style={[styles.bar, { backgroundColor: theme.card, borderTopColor: theme.border, paddingBottom: insets.bottom + 12 }]}>
      {action ? (
        <Pressable
          onPress={action.onPress}
          disabled={steps.locked}
          style={({ pressed }) => [styles.action, clickable, { backgroundColor: theme.primary, opacity: pressed ? 0.85 : 1 }]}
          accessibilityRole="button"
        >
          {steps.locked ? (
            <ActivityIndicator color={theme.onPrimary} />
          ) : (
            <ThemedText style={[styles.actionText, { color: theme.onPrimary }]}>{action.label}</ThemedText>
          )}
        </Pressable>
      ) : (
        <ThemedText style={[styles.body, styles.center, { color: theme.textSecondary }]}>{hint}</ThemedText>
      )}
    </View>
  );
};

const clickable = Platform.select({ web: { cursor: 'pointer' } as object, default: {} }) as object;

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  card: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 16 },
  section: { paddingVertical: 14, gap: 10 },
  divided: { borderTopWidth: 1 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  row: { flexDirection: 'row', gap: 8 },
  name: { fontSize: 18, lineHeight: 25, fontWeight: '700' },
  body: { fontSize: 14, lineHeight: 21 },
  small: { fontSize: 13, lineHeight: 18 },
  items: { gap: 4 },
  qty: { minWidth: 26, fontWeight: '700' },
  bar: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 12 },
  action: { minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  actionText: { fontSize: 16, lineHeight: 22, fontWeight: '700' },
});
