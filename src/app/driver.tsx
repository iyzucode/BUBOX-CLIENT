import React, { useState } from 'react';

import { StaffDoneList, StaffOrderCard, StaffSection } from '@/components/staff/StaffOrderCard';
import { StaffEmpty, StaffGate, StaffScreen } from '@/components/staff/StaffScreen';
import { StaffSummary } from '@/components/staff/StaffSummary';
import { isDriver, isOutletSeller } from '@/features/auth/roles';
import { toDateKey } from '@/features/order/dateUtils';
import { useDailyDeliveries } from '@/features/order/useOrders';
import { staffLoadError, useStaffSteps } from '@/features/order/useStaffSteps';
import { useAuthStore } from '@/store/useAuthStore';
import type { DailyOrderDay } from '@/types/order';

/** Layar kerja driver di HP: kiriman yang ditugaskan kepadanya. */
export default function DriverScreen() {
  return (
    <StaffGate allow={isDriver}>
      <DriverBoard />
    </StaffGate>
  );
}

const DriverBoard: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const date = pickedDate ?? toDateKey(new Date());
  const { data, isPending, isFetching, error, refetch } = useDailyDeliveries(date);
  const steps = useStaffSteps();

  // Server sudah menyaring untuk driver; admin / dapur yang juga driver menerima semua kiriman
  const days = (data?.deliveries ?? []).filter((d) => d.driverUserId === user?.id);
  const onTheWay = days.filter((d) => d.statusCode === 'OUT_FOR_DELIVERY');
  const ready = days.filter((d) => d.statusCode === 'READY');
  const cooking = days.filter((d) => d.statusCode === 'CONFIRMED' || d.statusCode === 'PREPARING');
  const done = days.filter((d) => d.statusCode === 'DELIVERED');

  const card = (day: DailyOrderDay, action?: { label: string; onPress: () => void }, hint?: string) => (
    <StaffOrderCard key={day.orderDayId} day={day} action={action} hint={hint} busy={steps.busyId === day.orderDayId} disabled={steps.locked} />
  );

  return (
    <StaffScreen
      title="Kiriman Saya"
      subtitle={user?.fullName ?? ''}
      date={date}
      onChangeDate={setPickedDate}
      switchTo={isOutletSeller(user?.roles) ? { label: 'Outlet', href: '/outlet' } : undefined}
      isLoading={isPending}
      isRefreshing={isFetching && !isPending}
      onRefresh={() => refetch()}
      error={staffLoadError(error, 'Gagal memuat kiriman.')}
    >
      {days.length === 0 ? (
        <StaffEmpty title="Belum ada kiriman" message="Kiriman yang ditugaskan kepada Anda di tanggal ini akan tampil di sini." />
      ) : (
        <>
          <StaffSummary
            days={days}
            counts={[
              { label: 'Belum berangkat', value: ready.length + cooking.length },
              { label: 'Sedang diantar', value: onTheWay.length },
              { label: 'Terkirim', value: done.length },
            ]}
          />
          <StaffSection title="Sedang diantar" count={onTheWay.length}>
            {onTheWay.map((d) => card(d, { label: 'Terkirim', onPress: () => steps.finish(d, 'DELIVERED') }))}
          </StaffSection>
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
            {ready.map((d) => card(d, { label: 'Berangkat', onPress: () => steps.advance(d, 'OUT_FOR_DELIVERY') }))}
          </StaffSection>
          <StaffSection title="Masih di dapur" count={cooking.length}>
            {cooking.map((d) => card(d, undefined, 'Tombol berangkat muncul setelah dapur selesai'))}
          </StaffSection>
          <StaffSection title="Terkirim" count={done.length}>
            <StaffDoneList days={done} />
          </StaffSection>
        </>
      )}
    </StaffScreen>
  );
};
