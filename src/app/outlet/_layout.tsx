import { Stack } from 'expo-router';
import React from 'react';

import { StaffGate } from '@/components/staff/StaffScreen';
import { isOutletSeller } from '@/features/auth/roles';
import { useTheme } from '@/hooks/use-theme';

/** Area kerja penjual outlet. Menu lain (stok, jual) tinggal ditambah sebagai layar di folder ini. */
export default function OutletLayout() {
  const theme = useTheme();
  return (
    <StaffGate allow={isOutletSeller}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.background } }} />
    </StaffGate>
  );
}
