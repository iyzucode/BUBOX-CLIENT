import React from 'react';
import { Platform } from 'react-native';

import { ThemedText } from '@/components/themed-text';

/**
 * Ikon garis untuk layar Dapur & Validasi Dapur, gaya sama dengan ikon sidebar admin
 * (stroke 2, ujung bulat). Layar admin dipakai di web desktop; native memakai glyph cadangan.
 */
export type KitchenIconName =
  | 'store'
  | 'scooter'
  | 'pot'
  | 'note'
  | 'lock'
  | 'calendar'
  | 'check'
  | 'checkCircle'
  | 'x'
  | 'clock'
  | 'alert'
  | 'chevronLeft'
  | 'chevronRight'
  | 'chevronDown'
  | 'chevronUp'
  | 'sun';

const FALLBACK: Record<KitchenIconName, string> = {
  store: '▣',
  scooter: '➜',
  pot: '◍',
  note: '✎',
  lock: '●',
  calendar: '▦',
  check: '✓',
  checkCircle: '✓',
  x: '✕',
  clock: '◷',
  alert: '!',
  chevronLeft: '‹',
  chevronRight: '›',
  chevronDown: '⌄',
  chevronUp: '⌃',
  sun: '☀',
};

const paths = (name: KitchenIconName) => {
  switch (name) {
    case 'store':
      return (
        <>
          <path d="M3 9l1.5-5h15L21 9" />
          <path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
          <path d="M5 11.5V20h14v-8.5" />
          <path d="M10 20v-5h4v5" />
        </>
      );
    case 'scooter':
      return (
        <>
          <circle cx="6" cy="17" r="2.5" />
          <circle cx="18" cy="17" r="2.5" />
          <path d="M8.5 17h7" />
          <path d="M15 6h2.5l2 8.5" />
          <path d="M6 14.5V11h7l2.5 6" />
        </>
      );
    case 'pot':
      return (
        <>
          <path d="M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" />
          <path d="M2 10h2M20 10h2" />
          <path d="M9 3c-.8 1 .8 2 0 3M12 3c-.8 1 .8 2 0 3M15 3c-.8 1 .8 2 0 3" />
        </>
      );
    case 'note':
      return (
        <>
          <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
          <path d="M14 3v6h6" />
          <path d="M8 13h8M8 17h5" />
        </>
      );
    case 'lock':
      return (
        <>
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </>
      );
    case 'calendar':
      return (
        <>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M16 3v4M8 3v4M3 10h18" />
        </>
      );
    case 'check':
      return <polyline points="5 12.5 10 17.5 19 7" />;
    case 'checkCircle':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <polyline points="8 12.5 11 15.5 16 9.5" />
        </>
      );
    case 'x':
      return <path d="M6 6l12 12M18 6L6 18" />;
    case 'clock':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <polyline points="12 7 12 12 15.5 14" />
        </>
      );
    case 'alert':
      return (
        <>
          <path d="M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
          <path d="M12 9v4M12 17h.01" />
        </>
      );
    case 'chevronLeft':
      return <polyline points="15 18 9 12 15 6" />;
    case 'chevronRight':
      return <polyline points="9 18 15 12 9 6" />;
    case 'chevronDown':
      return <polyline points="6 9 12 15 18 9" />;
    case 'chevronUp':
      return <polyline points="6 15 12 9 18 15" />;
    case 'sun':
      return (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </>
      );
  }
};

export const KitchenIcon: React.FC<{ name: KitchenIconName; color: string; size?: number; strokeWidth?: number }> = ({
  name,
  color,
  size = 20,
  strokeWidth = 2,
}) => {
  if (Platform.OS === 'web') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        style={{ flexShrink: 0, display: 'block' }}
      >
        {paths(name)}
      </svg>
    );
  }
  return <ThemedText style={{ color, fontSize: size * 0.8, lineHeight: size, width: size, textAlign: 'center' }}>{FALLBACK[name]}</ThemedText>;
};

/** Ikon kelompok: outlet (Ambil Sendiri) atau zona (Pesan Antar). */
export const groupIconName = (kind: 'OUTLET' | 'ZONE'): KitchenIconName => (kind === 'OUTLET' ? 'store' : 'scooter');
