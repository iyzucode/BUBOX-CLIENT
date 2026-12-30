import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { DriverHeader } from '@/components/driver/DriverHeader';
import { DriverTaskCard } from '@/components/driver/DriverTaskCard';
import { StaffSection } from '@/components/staff/StaffOrderCard';
import { StaffBody, StaffEmpty } from '@/components/staff/StaffScreen';
import { toDateKey } from '@/features/order/dateUtils';
import { useMyDeliveries } from '@/features/order/useMyDeliveries';
import { staffLoadError, useStaffSteps } from '@/features/order/useStaffSteps';
import { useTheme } from '@/hooks/use-theme';
import type { DailyOrderDay } from '@/types/order';

/** Daftar kiriman driver hari ini; ketuk satu kiriman untuk detail dan langkah berikutnya. */
export default function DriverListScreen() {
  const theme = useTheme();
  const router = useRouter();
  const date = toDateKey(new Date());
  const { days, isPending, isFetching, error, refetch } = useMyDeliveries(date);
  const steps = useStaffSteps();

  const onTheWay = days.filter((d) => d.statusCode === 'OUT_FOR_DELIVERY');
  const ready = days.filter((d) => d.statusCode === 'READY');
  const cooking = days.filter((d) => d.statusCode === 'CONFIRMED' || d.statusCode === 'PREPARING');
  const done = days.filter((d) => d.statusCode === 'DELIVERED');

  const cards = (list: DailyOrderDay[]) =>
    list.map((d) => (
      <DriverTaskCard key={d.orderDayId} day={d} onPress={() => router.push({ pathname: '/driver/detail', params: { id: d.orderDayId, date } })} />
    ));

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <DriverHeader
        date={date}
        done={done.length}
        // Yang dibatalkan admin tidak dihitung sebagai kiriman
        total={onTheWay.length + ready.length + cooking.length + done.length}
        cashReceived={days.reduce((sum, d) => sum + (d.cashReceived ?? 0), 0)}
      />
      <StaffBody
        isLoading={isPending}
        isRefreshing={isFetching && !isPending}
        onRefresh={refetch}
        error={staffLoadError(error, 'Gagal memuat kiriman.')}
      >
        {days.length === 0 ? (
          <StaffEmpty title="Belum ada kiriman" message="Kiriman yang ditugaskan kepada Anda hari ini akan tampil di sini." />
        ) : (
          <>
            <StaffSection title="Sedang diantar" count={onTheWay.length}>{cards(onTheWay)}</StaffSection>
            <StaffSection
              title="Siap diantar"
              count={ready.length}
              bulk={{
                label: 'Berangkat semua',
                busy: steps.bulkBusy,
                disabled: steps.locked,
                onPress: () =>
                  steps.advanceAll(ready, 'OUT_FOR_DELIVERY', 'Berangkat Semua?', `${ready.length} kiriman akan ditandai sedang diantar.`, 'berangkat'),
              }}
            >
              {cards(ready)}
            </StaffSection>
            <StaffSection title="Masih di dapur" count={cooking.length}>{cards(cooking)}</StaffSection>
            <StaffSection title="Terkirim" count={done.length}>{cards(done)}</StaffSection>
          </>
        )}
      </StaffBody>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
