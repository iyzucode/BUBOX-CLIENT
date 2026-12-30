import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { StaffIcon } from '@/components/staff/StaffIcons';
import { StaffDoneList, StaffOrderCard, StaffSection } from '@/components/staff/StaffOrderCard';
import { StaffEmpty, StaffScreen } from '@/components/staff/StaffScreen';
import { StaffSummary } from '@/components/staff/StaffSummary';
import { ThemedText } from '@/components/themed-text';
import { isDriver } from '@/features/auth/roles';
import { toDateKey } from '@/features/order/dateUtils';
import { useOutletPickups } from '@/features/order/useOrders';
import { staffLoadError, useStaffSteps } from '@/features/order/useStaffSteps';
import { useTheme } from '@/hooks/use-theme';
import { useAuthStore } from '@/store/useAuthStore';
import type { DailyOrderDay } from '@/types/order';

const digits = (value: string) => value.replace(/\D/g, '').replace(/^(62|0)/, '');

function matches(day: DailyOrderDay, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const phone = digits(q);
  return (
    day.orderNumber.toLowerCase().includes(q) ||
    day.customerName.toLowerCase().includes(q) ||
    (phone.length >= 3 && digits(day.customerPhone ?? '').includes(phone))
  );
}

/** Layar kerja penjual outlet di HP: menerima kiriman dapur dan menyerahkan pesanan Ambil Sendiri. */
export default function OutletPickupsScreen() {
  const theme = useTheme();
  const user = useAuthStore((s) => s.user);
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const [outletId, setOutletId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const date = pickedDate ?? toDateKey(new Date());
  const { data, isPending, isFetching, error, refetch } = useOutletPickups(date);
  const steps = useStaffSteps();

  const outlets = data?.outlets ?? [];
  const many = outlets.length > 1;
  const activeOutlet = outlets.find((o) => o.id === outletId) ?? (many ? null : outlets[0]);

  const days = (data?.pickups ?? []).filter((d) => !activeOutlet || d.outlet?.outletId === activeOutlet.id);
  const shown = days.filter((d) => matches(d, query));
  const byStatus = (list: DailyOrderDay[], ...codes: DailyOrderDay['statusCode'][]) => list.filter((d) => codes.includes(d.statusCode));
  const waiting = byStatus(shown, 'AT_OUTLET');
  const incoming = byStatus(shown, 'READY');
  const cooking = byStatus(shown, 'CONFIRMED', 'PREPARING');
  const done = byStatus(shown, 'PICKED_UP');

  const card = (day: DailyOrderDay, action?: { label: string; onPress: () => void }, hint?: string) => (
    <StaffOrderCard
      key={day.orderDayId}
      day={day}
      action={action}
      hint={hint}
      outletName={many && !activeOutlet ? day.outlet?.name : undefined}
      busy={steps.busyId === day.orderDayId}
      disabled={steps.locked}
    />
  );

  return (
    <StaffScreen
      title="Pesanan Outlet"
      subtitle={activeOutlet ? [activeOutlet.name, activeOutlet.pickupHours].filter(Boolean).join(' · ') : many ? `${outlets.length} outlet` : user?.fullName ?? ''}
      date={date}
      onChangeDate={setPickedDate}
      switchTo={isDriver(user?.roles) ? { label: 'Driver', href: '/driver' } : undefined}
      isLoading={isPending}
      isRefreshing={isFetching && !isPending}
      onRefresh={() => refetch()}
      error={staffLoadError(error, 'Gagal memuat pesanan outlet.')}
    >
      {outlets.length === 0 ? (
        <StaffEmpty title="Belum menjaga outlet" message="Minta admin menugaskan akun Anda di menu Outlet." />
      ) : (
        <>
          {many ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {[{ id: null, name: 'Semua outlet' }, ...outlets].map((o) => {
                const active = (activeOutlet?.id ?? null) === o.id;
                return (
                  <Pressable
                    key={o.id ?? 'all'}
                    onPress={() => setOutletId(o.id)}
                    style={[styles.chip, clickable, { backgroundColor: active ? theme.primary : theme.card, borderColor: active ? theme.primary : theme.border }]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <ThemedText style={[styles.chipText, { color: active ? theme.onPrimary : theme.text }]}>{o.name}</ThemedText>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {days.length === 0 ? (
            <StaffEmpty title="Belum ada pesanan" message="Pesanan Ambil Sendiri untuk tanggal ini akan tampil di sini." />
          ) : (
            <>
              <StaffSummary
                days={days}
                counts={[
                  { label: 'Belum tiba', value: byStatus(days, 'CONFIRMED', 'PREPARING', 'READY').length },
                  { label: 'Siap diambil', value: byStatus(days, 'AT_OUTLET').length },
                  { label: 'Sudah diambil', value: byStatus(days, 'PICKED_UP').length },
                ]}
              />
              <View style={[styles.search, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <StaffIcon name="search" color={theme.textSecondary} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Cari nama, nomor pesanan, atau HP"
                  placeholderTextColor={theme.textSecondary}
                  accessibilityLabel="Cari pesanan"
                  autoCorrect={false}
                  style={[styles.searchInput, { color: theme.text }]}
                />
                {query ? (
                  <Pressable onPress={() => setQuery('')} style={[styles.clear, clickable]} accessibilityRole="button" accessibilityLabel="Hapus pencarian">
                    <ThemedText style={[styles.chipText, { color: theme.textSecondary }]}>Hapus</ThemedText>
                  </Pressable>
                ) : null}
              </View>

              {shown.length === 0 ? <StaffEmpty title="Tidak ditemukan" message="Coba nama atau 6 huruf terakhir nomor pesanan." /> : null}

              <StaffSection title="Siap diambil" count={waiting.length}>
                {waiting.map((d) => card(d, { label: 'Sudah Diambil', onPress: () => steps.finish(d, 'PICKED_UP') }))}
              </StaffSection>
              <StaffSection
                title="Dikirim dari dapur"
                count={incoming.length}
                bulk={{
                  label: 'Terima semua',
                  busy: steps.bulkBusy,
                  disabled: steps.locked,
                  onPress: () =>
                    steps.advanceAll(incoming, 'AT_OUTLET', 'Terima Semua Pesanan?', `Pastikan ${incoming.length} pesanan sudah tiba di outlet. Pelanggan akan melihat pesanannya siap diambil.`, 'diterima'),
                }}
              >
                {incoming.map((d) => card(d, { label: 'Terima di Outlet', onPress: () => steps.advance(d, 'AT_OUTLET') }))}
              </StaffSection>
              <StaffSection title="Masih di dapur" count={cooking.length}>
                {cooking.map((d) => card(d, undefined, 'Tombol terima muncul setelah dapur selesai'))}
              </StaffSection>
              <StaffSection title="Sudah diambil" count={done.length}>
                <StaffDoneList days={done} />
              </StaffSection>
            </>
          )}
        </>
      )}
    </StaffScreen>
  );
}

const clickable = Platform.select({ web: { cursor: 'pointer' } as object, default: {} }) as object;

const styles = StyleSheet.create({
  chips: { gap: 8 },
  chip: { minHeight: 44, borderWidth: 1, borderRadius: 999, paddingHorizontal: 16, justifyContent: 'center' },
  chipText: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 14, paddingLeft: 12, paddingRight: 4, minHeight: 48 },
  searchInput: { flex: 1, minWidth: 0, fontSize: 16, minHeight: 44, ...(Platform.select({ web: { outlineStyle: 'none' } as object, default: {} }) as object) },
  clear: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' },
});
