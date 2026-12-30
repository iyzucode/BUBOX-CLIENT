import React from 'react';
import { Platform } from 'react-native';

import { ThemedText } from '@/components/themed-text';

export type StaffIconName = 'map' | 'whatsapp' | 'phone' | 'refresh' | 'back' | 'next' | 'search' | 'check' | 'store' | 'delivery';

const FALLBACK: Record<StaffIconName, string> = {
  map: '📍', whatsapp: '💬', phone: '📞', refresh: '↻', back: '‹', next: '›', search: '🔍', check: '✓', store: '▣', delivery: '➜',
};

const PATHS: Record<StaffIconName, React.ReactNode> = {
  map: (
    <>
      <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </>
  ),
  whatsapp: (
    <>
      <path d="M3.5 20.5l1.300-4.400A8.5 8.5 0 1 1 8 19.300z" />
      <path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.800-2.200-1.200-1 1c-1.300-.6-2.200-1.5-2.800-2.800l1-1L10.300 7z" />
    </>
  ),
  phone: (
    <path d="M6.5 3.5h3l1.5 4.300-2 1.5a12 12 0 0 0 5.700 5.700l1.5-2 4.300 1.5v3a2 2 0 0 1-2.200 2A17 17 0 0 1 4.5 5.700a2 2 0 0 1 2-2.200z" />
  ),
  refresh: (
    <>
      <path d="M20 11a8 8 0 1 0-2.300 6.300" />
      <path d="M20 5v6h-6" />
    </>
  ),
  back: <path d="M15 5l-7 7 7 7" />,
  next: <path d="M9 5l7 7-7 7" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </>
  ),
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  store: (
    <>
      <path d="M3 9l1.5-5h15L21 9" />
      <path d="M4.5 11.5V20h15v-8.5" />
      <path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
    </>
  ),
  delivery: (
    <g fill="currentColor" stroke="none">
      <path d="M19 7c0-1.100-.9-2-2-2h-3v2h3v2.650L13.520 14H10V9H6c-2.210 0-4 1.790-4 4v3h2c0 1.660 1.340 3 3 3s3-1.340 3-3h4.480L19 10.350V7zM7 17c-.550 0-1-.450-1-1h2c0 .550-.450 1-1 1z" />
      <path d="M5 6h5v2H5z" />
      <path d="M19 13c-1.660 0-3 1.340-3 3s1.340 3 3 3 3-1.340 3-3-1.340-3-3-3zm0 4c-.550 0-1-.450-1-1s.450-1 1-1 1 .450 1 1-.450 1-1 1z" />
    </g>
  ),
};

export const StaffIcon: React.FC<{ name: StaffIconName; color: string; size?: number }> = ({ name, color, size = 20 }) =>
  Platform.OS === 'web' ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color }} aria-hidden>
      {PATHS[name]}
    </svg>
  ) : (
    <ThemedText style={{ fontSize: size * 0.8, color }}>{FALLBACK[name]}</ThemedText>
  );
