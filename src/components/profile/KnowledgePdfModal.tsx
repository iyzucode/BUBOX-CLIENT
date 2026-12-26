import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useProfilePalette } from '@/components/profile/profilePalette';
import { AdminIcon } from '@/components/ui/AdminIcon';
import { Brand } from '@/constants/theme';
import { openPdf, PdfPage } from '@/features/knowledge/pdfjs';

const ZOOMS = [1, 1.5, 2, 3];
const PAGE_GAP = 8;
/** Batas luas canvas agar aman di Safari iOS (maks. ±16,7 juta piksel). */
const MAX_CANVAS_PIXELS = 12_000_000;

/** Pop-up pembaca PDF (web). Halaman digambar sendiri karena browser Android tidak menampilkan PDF di dalam halaman. */
export const KnowledgePdfModal: React.FC<{ title: string; url: string; onClose: () => void }> = ({ title, url, onClose }) => {
  const palette = useProfilePalette();
  const [pages, setPages] = useState<PdfPage[] | null>(null);
  const [percent, setPercent] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [zoom, setZoom] = useState(0);

  useEffect(() => {
    let active = true;
    const pdf = openPdf(url, (fraction) => active && setPercent(Math.round(fraction * 100)));
    pdf.pages.then((loaded) => active && setPages(loaded)).catch(() => active && setFailed(true));
    return () => {
      active = false;
      pdf.close();
    };
  }, [url, attempt]);

  const retry = () => {
    setFailed(false);
    setPercent(0);
    setAttempt((n) => n + 1);
  };

  const zoomButton = (label: string, symbol: string, next: number) => {
    const disabled = !pages || next < 0 || next >= ZOOMS.length;
    return (
      <Pressable
        onPress={() => setZoom(next)}
        disabled={disabled}
        style={[styles.headerBtn, disabled && styles.disabled]}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <ThemedText style={[styles.zoomText, { color: palette.cardTitle }]}>{symbol}</ThemedText>
      </Pressable>
    );
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Tutup materi" />
        <View style={[styles.card, { backgroundColor: palette.cardBg }]}>
          <View style={[styles.header, { borderBottomColor: palette.divider }]}>
            <ThemedText style={[styles.title, { color: palette.cardTitle }]} numberOfLines={2}>
              {title}
            </ThemedText>
            {zoomButton('Perkecil', '−', zoom - 1)}
            {zoomButton('Perbesar', '+', zoom + 1)}
            <Pressable onPress={onClose} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel="Tutup">
              <AdminIcon name="x" color={palette.cardTitle} size={22} />
            </Pressable>
          </View>

          {pages ? (
            <PdfPages pages={pages} zoom={ZOOMS[zoom]} background={palette.screenBg} />
          ) : failed ? (
            <Pressable onPress={retry} style={styles.center} accessibilityRole="button">
              <ThemedText style={[styles.message, { color: palette.cardSubtext }]}>Materi gagal dibuka. Ketuk untuk coba lagi.</ThemedText>
            </Pressable>
          ) : (
            <View style={styles.center}>
              <ActivityIndicator color={Brand.orange} />
              <ThemedText style={[styles.message, { color: palette.cardSubtext }]}>Memuat materi… {percent}%</ThemedText>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const PdfPages: React.FC<{ pages: PdfPage[]; zoom: number; background: string }> = ({ pages, zoom, background }) => {
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const [baseWidth, setBaseWidth] = useState(0);
  const lastZoom = useRef(zoom);
  // Titik tengah layar; dicatat saat menggulir karena browser menggeser posisi begitu ukuran halaman berubah
  const center = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (!scroller) return;
    const observer = new ResizeObserver(() => {
      setBaseWidth(scroller.clientWidth - PAGE_GAP * 2);
      center.current = { x: scroller.scrollLeft + scroller.clientWidth / 2, y: scroller.scrollTop + scroller.clientHeight / 2 };
    });
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [scroller]);

  // Bagian yang sedang dibaca tetap di tengah saat diperbesar / diperkecil
  useLayoutEffect(() => {
    const ratio = zoom / lastZoom.current;
    lastZoom.current = zoom;
    if (!scroller || ratio === 1) return;
    const { clientHeight, clientWidth } = scroller;
    scroller.scrollTo({ top: center.current.y * ratio - clientHeight / 2, left: center.current.x * ratio - clientWidth / 2 });
  }, [scroller, zoom]);

  return (
    <div
      ref={setScroller}
      onScroll={({ currentTarget: el }) => {
        center.current = { x: el.scrollLeft + el.clientWidth / 2, y: el.scrollTop + el.clientHeight / 2 };
      }}
      style={{ flex: 1, minHeight: 0, overflow: 'auto', overflowAnchor: 'none', scrollbarGutter: 'stable', overscrollBehavior: 'contain', padding: PAGE_GAP, boxSizing: 'border-box', background }}
    >
      {scroller && baseWidth > 0
        ? pages.map((page, i) => <PdfPageView key={i} page={page} label={`Halaman ${i + 1}`} width={Math.floor(baseWidth * zoom)} gap={PAGE_GAP * zoom} root={scroller} />)
        : null}
    </div>
  );
};

/** Satu halaman; hanya digambar saat dekat dengan layar supaya materi panjang tidak menghabiskan memori ponsel. */
const PdfPageView: React.FC<{ page: PdfPage; label: string; width: number; gap: number; root: HTMLElement }> = ({ page, label, width, gap, root }) => {
  const host = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const size = page.getViewport({ scale: 1 });
  const height = Math.round((width * size.height) / size.width);

  useEffect(() => {
    if (!host.current) return;
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { root, rootMargin: '600px' });
    observer.observe(host.current);
    return () => observer.disconnect();
  }, [root]);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    if (!near) {
      element.replaceChildren();
      return;
    }
    const density = Math.min(window.devicePixelRatio || 1, Math.sqrt(MAX_CANVAS_PIXELS / (width * height)));
    const viewport = page.getViewport({ scale: (width * density) / size.width });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    canvas.style.cssText = 'display:block;width:100%;height:100%';
    const task = page.render({ canvas, viewport });
    // Gambar lama tetap terlihat sampai yang baru selesai
    task.promise.then(() => element.replaceChildren(canvas)).catch(() => {});
    return () => task.cancel();
  }, [near, page, width, height, size.width]);

  return <div ref={host} role="img" aria-label={label} style={{ width, height, marginBottom: gap, background: '#FFFFFF' }} />;
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  card: {
    width: '100%',
    maxWidth: 760,
    height: '92%',
    borderRadius: 18,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 6,
    borderBottomWidth: 1,
  },
  title: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
  },
  headerBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomText: {
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.3,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  message: {
    fontSize: 14,
    textAlign: 'center',
  },
});
