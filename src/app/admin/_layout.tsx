import { Stack, usePathname } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { NotFoundScreen } from '@/components/ui/NotFoundScreen';
import { canOpenAdminPath, hasAdminAccess, isAdminPath } from '@/features/auth/adminAccess';
import { useHydrated } from '@/hooks/use-hydrated';
import { useTheme } from '@/hooks/use-theme';
import { useAuthStore } from '@/store/useAuthStore';

/** Penjaga area admin: tanpa peran yang sesuai, layarnya tidak pernah dirender dan yang tampil adalah 404. */
export default function AdminLayout() {
  const theme = useTheme();
  const pathname = usePathname();
  const hydrated = useHydrated();
  // Area admin bisa masih terpasang di belakang layar lain; di sana cukup dicek peran stafnya
  const allowed = useAuthStore((s) =>
    isAdminPath(pathname) ? canOpenAdminPath(pathname, s.user?.roles) : hasAdminAccess(s.user?.roles)
  );

  // HTML statis belum tahu siapa penggunanya: kosong dulu, bukan isi layar admin atau 404
  if (!hydrated) return <View style={{ flex: 1, backgroundColor: theme.background }} />;
  if (!allowed) return <NotFoundScreen inAdminArea />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: theme.background },
      }}
    />
  );
}
