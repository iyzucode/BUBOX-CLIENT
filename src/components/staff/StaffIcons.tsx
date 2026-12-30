import React from 'react';
import { Platform } from 'react-native';

import { ThemedText } from '@/components/themed-text';

export type StaffIconName = 'map' | 'whatsapp' | 'phone' | 'refresh' | 'back' | 'next' | 'search' | 'check';

const FALLBACK: Record<StaffIconName, string> = {
  map: '📍', whatsapp: '💬', phone: '📞', refresh: '↻', back: '‹', next: '›', search: '🔍', check: '✓',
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
};

export const StaffIcon: React.FC<{ name: StaffIconName; color: string; size?: number }> = ({ name, color, size = 20 }) =>
  Platform.OS === 'web' ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {PATHS[name]}
    </svg>
  ) : (
    <ThemedText style={{ fontSize: size * 0.8, color }}>{FALLBACK[name]}</ThemedText>
  );
