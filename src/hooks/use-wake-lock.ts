import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

type WakeLockSentinelLike = { release: () => Promise<void>; addEventListener: (type: 'release', cb: () => void) => void };
type WakeLockNavigator = Navigator & { wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> } };

/**
 * Menjaga layar tetap menyala selama halaman terbuka (Screen Wake Lock API, web).
 * Browser melepas kunci saat tab disembunyikan, jadi diminta ulang ketika tab terlihat lagi.
 * Mengembalikan true bila layar sedang dijaga menyala.
 */
export function useWakeLock(enabled = true): boolean {
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!enabled || Platform.OS !== 'web' || typeof document === 'undefined') return;
    const nav = navigator as WakeLockNavigator;
    if (!nav.wakeLock) return;

    let sentinel: WakeLockSentinelLike | null = null;
    let disposed = false;

    const acquire = async () => {
      if (disposed || document.visibilityState !== 'visible' || sentinel) return;
      try {
        const next = await nav.wakeLock!.request('screen');
        if (disposed) {
          void next.release();
          return;
        }
        sentinel = next;
        setActive(true);
        next.addEventListener('release', () => {
          sentinel = null;
          setActive(false);
        });
      } catch {
        // Ditolak browser (mis. hemat baterai): layar mengikuti pengaturan sistem
        setActive(false);
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') void acquire();
    };

    void acquire();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (sentinel) void sentinel.release();
      sentinel = null;
    };
  }, [enabled]);

  return active;
}
