import { DarkTheme, DefaultTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';

import { AppThemeProvider, useThemeContext } from '@/context/ThemeContext';
import { AppSidebar } from '@/components/ui/AppSidebar';
import { AppDialogHost } from '@/components/ui/AppDialog';
// Tampilan desktop penuh (dengan sidebar) hanya untuk area admin; customer dibatasi kolom ini
import { CUSTOMER_MAX_WIDTH } from '@/hooks/use-customer-layout';
import { useDesktopViewport } from '@/hooks/use-desktop-viewport';
import { useHydrated } from '@/hooks/use-hydrated';
import { useDriverAreaRedirect } from '@/features/auth/useDriverAreaRedirect';
import { useSessionExpiryRedirect } from '@/features/auth/useSessionExpiryRedirect';


function RootLayoutContent() {
  useSessionExpiryRedirect();
  useDriverAreaRedirect();
  const { theme, isDark } = useThemeContext();
  const { width } = useWindowDimensions();
  const pathname = usePathname();
  // HTML statis dibuat dengan lebar 0 (tanpa kolom 768px / sidebar). Render pertama di browser
  // harus sama agar hydrate tidak "membekukan" layout mobile; setelah itu pakai lebar asli.
  const hydrated = useHydrated();
  const isDesktop = hydrated && width > CUSTOMER_MAX_WIDTH;

  // Admin & role internal: layout desktop dengan sidebar, dikunci ke tampilan desktop (web) walau
  // dibuka di HP. Customer: tanpa sidebar, konten dibatasi 768px di tengah layar.
  const isAdminArea = pathname === '/admin' || pathname.startsWith('/admin/');
  useDesktopViewport(isAdminArea);
  // Di web, area admin selalu desktop (viewport dikunci 1280px). Lebar dari useWindowDimensions tetap
  // lebar fisik HP (react-native-web menghitungnya dari visualViewport × zoom), jadi tidak dipakai di sini.
  const adminDesktop = isAdminArea && (isDesktop || (hydrated && Platform.OS === 'web'));
  const showSidebar = adminDesktop;
  const constrainCustomer = isDesktop && !isAdminArea;

  return (
    <ThemeProvider value={isDark ? DarkTheme : DefaultTheme}>
      <View
        style={[
          styles.container,
          { backgroundColor: constrainCustomer ? theme.backgroundElement : theme.background },
          showSidebar && styles.desktopContainer,
        ]}
      >
        {showSidebar && <AppSidebar />}

        <View
          style={[
            styles.content,
            { backgroundColor: theme.background },
            constrainCustomer && [styles.customerColumn, { borderColor: theme.border }],
          ]}
        >
          <Stack
            screenOptions={{
              headerShown: false,
              animation: 'slide_from_right',
              contentStyle: { backgroundColor: theme.background },
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="order" />
            <Stack.Screen name="profile" />
            <Stack.Screen name="profile-detail" />
            <Stack.Screen name="profile-edit" />
            <Stack.Screen name="addresses" />
            <Stack.Screen name="help" />
            <Stack.Screen name="report-problem" />
            <Stack.Screen name="about" />
            <Stack.Screen name="language" />
            <Stack.Screen name="knowledge" />
            <Stack.Screen name="address-form" />
            <Stack.Screen name="explore" />
            <Stack.Screen name="payment" />
            <Stack.Screen name="voucher" />
            <Stack.Screen name="orders" />
            <Stack.Screen name="order-detail" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="oauth-redirect" />
            <Stack.Screen name="admin/index" />
            <Stack.Screen name="admin/menu" />
            <Stack.Screen name="admin/menu-form" />
            <Stack.Screen name="admin/menu-categories" />
            <Stack.Screen name="admin/orders" />
            <Stack.Screen name="admin/sales-report" />
            <Stack.Screen name="admin/menu-costs" />
            <Stack.Screen name="admin/book-closing" />
            <Stack.Screen name="admin/book-closing-detail" />
            <Stack.Screen name="admin/delivery-board" />
            <Stack.Screen name="admin/kitchen-validation" />
            <Stack.Screen name="admin/kitchen" />
            <Stack.Screen name="admin/delivery-areas" />
            <Stack.Screen name="admin/delivery-zones" />
            <Stack.Screen name="admin/outlets" />
            <Stack.Screen name="admin/outlet-form" />
            <Stack.Screen name="admin/settings" />
            <Stack.Screen name="admin/cutoff" />
            <Stack.Screen name="admin/payment" />
            <Stack.Screen name="admin/home-content" />
            <Stack.Screen name="admin/knowledge" />
            <Stack.Screen name="admin/vouchers" />
            <Stack.Screen name="admin/voucher-form" />
          </Stack>
        </View>
      </View>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});

    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const linkId = 'google-font-open-sans';
      if (!document.getElementById(linkId)) {
        const link = document.createElement('link');
        link.id = linkId;
        link.rel = 'stylesheet';
        link.href =
          'https://fonts.googleapis.com/css2?family=Open+Sans:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,400;1,600;1,700&display=swap';
        document.head.appendChild(link);
      }

      // Prevent iOS Safari from auto-zooming into inputs when focused
      const styleId = 'ios-safari-no-zoom';
      if (!document.getElementById(styleId)) {
        const style = document.createElement('style');
        style.id = styleId;
        style.innerHTML = `
          @media screen and (max-width: 768px) {
            input, textarea, select {
              font-size: 16px !important;
            }
          }
        `;
        document.head.appendChild(style);
      }
    }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AppThemeProvider>
        <RootLayoutContent />
        <AppDialogHost />
      </AppThemeProvider>
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  desktopContainer: {
    flexDirection: 'row',
  },
  content: {
    flex: 1,
    height: '100%',
  },
  customerColumn: {
    width: '100%',
    maxWidth: CUSTOMER_MAX_WIDTH,
    alignSelf: 'center',
    borderLeftWidth: 1,
    borderRightWidth: 1,
  },
});
