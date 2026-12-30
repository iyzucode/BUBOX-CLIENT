import { Stack } from 'expo-router';
import React from 'react';

import { StaffGate } from '@/components/staff/StaffScreen';
import { isDriver } from '@/features/auth/roles';
import { useTheme } from '@/hooks/use-theme';

/** Area kerja driver di HP: daftar kiriman dan detailnya. */
export default function DriverLayout() {
  const theme = useTheme();
  return (
    <StaffGate allow={isDriver}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.background } }} />
    </StaffGate>
  );
}
