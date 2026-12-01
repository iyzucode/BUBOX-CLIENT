import React, { useState } from 'react';
import {
  Image,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Brand } from '@/constants/theme';
import { useThemeContext } from '@/context/ThemeContext';
import { homeSectionConfig } from '@/features/home/homeSections';
import { usePublishedHomeContent } from '@/features/home/useHomeContent';
import type { HomeContent } from '@/types/homeContent';
import { resolveApiAssetUri } from '@/utils/apiAsset';

const GAP = 12;
/** Banner Info terbaru: lebar terhadap area konten (rasio 2:1 tetap); banner berikutnya mengintip. */
const NEWS_SCALE = 0.82;

/** Lebar area konten (dari layout), dipakai menghitung lebar kartu carousel. */
function useContainerWidth() {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  return { width, onLayout };
}

/** Ketiga bagian konten beranda; bagian tanpa konten aktif tidak ditampilkan. */
export function HomeContentSections() {
  const { data, isPending } = usePublishedHomeContent();
  const { isDark } = useThemeContext();
  const placeholder = { backgroundColor: isDark ? '#232326' : '#FDE8E3' };

  if (isPending) {
    // Kerangka selama memuat, ukurannya sama dengan tampilan akhir agar tidak melompat
    return (
      <>
        <Section title="Tentang kami">
          <View style={styles.skeletonText}>
            {[100, 96, 88, 60].map((w) => (
              <View key={w} style={[styles.skeletonLine, placeholder, { width: `${w}%` }]} />
            ))}
          </View>
        </Section>
        <Section title="Info terbaru">
          <View style={[styles.skeletonBanner, placeholder]} />
        </Section>
        <Section title="Kebanggaan kami">
          <View style={styles.row}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={[styles.skeletonPride, placeholder]} />
            ))}
          </View>
        </Section>
      </>
    );
  }

  return (
    <>
      {data?.about?.body ? (
        <Section title="Tentang kami">
          <AboutText text={data.about.body} />
        </Section>
      ) : null}
      {data && data.news.length > 0 ? (
        <Section title="Info terbaru">
          <NewsCarousel items={data.news} />
        </Section>
      ) : null}
      {data && data.pride.length > 0 ? (
        <Section title="Kebanggaan kami">
          <PrideStrip items={data.pride} />
        </Section>
      ) : null}
      {data && data.testimonials.length > 0 ? (
        <Section title="Testimoni">
          <Testimonials items={data.testimonials} />
        </Section>
      ) : null}
    </>
  );
}

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  const { theme } = useThemeContext();
  return (
    <View style={styles.section}>
      <ThemedText style={[styles.heading, { color: theme.text }]}>{title}</ThemedText>
      {children}
    </View>
  );
};

/** Tentang kami: satu paragraf teks dari admin (baris baru dipertahankan). */
const AboutText: React.FC<{ text: string }> = ({ text }) => {
  const { theme } = useThemeContext();
  return <ThemedText style={[styles.aboutText, { color: theme.textSecondary }]}>{text}</ThemedText>;
};

/** Titik penanda halaman carousel. */
const Dots: React.FC<{ count: number; active: number }> = ({ count, active }) => {
  const { isDark } = useThemeContext();
  if (count < 2) return null;
  return (
    <View style={styles.dots} accessibilityRole="none">
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={[
            styles.dot,
            i === active
              ? { width: 18, backgroundColor: Brand.orange }
              : { backgroundColor: isDark ? '#3F3F46' : '#F3C9BE' },
          ]}
        />
      ))}
    </View>
  );
};

/** Indeks kartu yang paling terlihat dari posisi scroll; state hanya berubah saat indeksnya berganti. */
function usePageIndex(step: number) {
  const [index, setIndex] = useState(0);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (step <= 0) return;
    setIndex(Math.max(0, Math.round(e.nativeEvent.contentOffset.x / step)));
  };
  return { index, onScroll };
}

// ==========================================
// Info terbaru: banner 2:1 satu per halaman
// ==========================================

const NewsCarousel: React.FC<{ items: HomeContent[] }> = ({ items }) => {
  const { width, onLayout } = useContainerWidth();
  const bannerWidth = Math.round(width * NEWS_SCALE);
  const { index, onScroll } = usePageIndex(bannerWidth + GAP);
  const ratio = homeSectionConfig('NEWS').aspectRatio;
  const { isDark } = useThemeContext();

  return (
    <View onLayout={onLayout}>
      {width > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={bannerWidth + GAP}
          decelerationRate="fast"
          disableIntervalMomentum
          onScroll={onScroll}
          scrollEventThrottle={32}
          contentContainerStyle={{ gap: GAP }}
          style={styles.carousel}
        >
          {items.map((item, i) => (
            <Image
              key={item.id}
              source={{ uri: resolveApiAssetUri(item.imageUrl) ?? undefined }}
              style={[styles.banner, styles.snapItem, { width: bannerWidth, height: bannerWidth / ratio, backgroundColor: isDark ? '#232326' : '#FDE8E3' }]}
              resizeMode="cover"
              accessibilityLabel={`Info terbaru ${i + 1} dari ${items.length}`}
            />
          ))}
        </ScrollView>
      ) : (
        <View style={styles.skeletonBanner} />
      )}
      <Dots count={items.length} active={index} />
    </View>
  );
};

// ==========================================
// Kebanggaan kami: 3 gambar per layar (lebih dari 3 → geser), tanpa teks
// ==========================================

const PrideStrip: React.FC<{ items: HomeContent[] }> = ({ items }) => {
  const { width, onLayout } = useContainerWidth();
  const { isDark } = useThemeContext();
  const ratio = homeSectionConfig('PRIDE').aspectRatio;
  // Tepat 3 kolom; bila lebih dari 3, kartu sedikit lebih sempit agar kartu ke-4 mengintip (tanda bisa digeser)
  const cardWidth = width > 0 ? (items.length > 3 ? (width - GAP * 2) / 3.25 : (width - GAP * 2) / 3) : 0;

  return (
    <View onLayout={onLayout}>
      {width > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          scrollEnabled={items.length > 3}
          snapToInterval={cardWidth + GAP}
          decelerationRate="fast"
          contentContainerStyle={{ gap: GAP }}
          style={styles.carousel}
        >
          {items.map((item, i) => (
            <Image
              key={item.id}
              source={{ uri: resolveApiAssetUri(item.imageUrl) ?? undefined }}
              style={[
                styles.prideImage,
                styles.snapItem,
                { width: cardWidth, height: cardWidth / ratio, backgroundColor: isDark ? '#232326' : '#FDE8E3' },
              ]}
              resizeMode="cover"
              accessibilityLabel={`Kebanggaan kami ${i + 1} dari ${items.length}`}
            />
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
};

// ==========================================
// Testimoni: kartu foto bulat + nama + kutipan
// ==========================================

const Testimonials: React.FC<{ items: HomeContent[] }> = ({ items }) => {
  const { width, onLayout } = useContainerWidth();
  const { theme, isDark } = useThemeContext();
  // Satu testimoni: selebar area. Lebih: 86% agar kartu berikutnya mengintip
  const cardWidth = width > 0 ? (items.length > 1 ? Math.round(width * 0.86) : width) : 0;
  const { index, onScroll } = usePageIndex(cardWidth + GAP);
  const cardBg = isDark ? '#1C1C1F' : '#FFFFFF';
  const border = isDark ? '#27272A' : '#F6D9D1';

  return (
    <View onLayout={onLayout}>
      {width > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={cardWidth + GAP}
          decelerationRate="fast"
          disableIntervalMomentum
          onScroll={onScroll}
          scrollEventThrottle={32}
          contentContainerStyle={{ gap: GAP }}
          style={styles.carousel}
        >
          {items.map((item) => (
            <View key={item.id} style={[styles.testiCard, styles.snapItem, { width: cardWidth, backgroundColor: cardBg, borderColor: border }]}>
              <ThemedText style={[styles.quoteMark, { color: Brand.orange }]}>“</ThemedText>
              <ThemedText style={[styles.quote, { color: theme.text }]} numberOfLines={5}>
                {item.body}
              </ThemedText>
              <View style={styles.person}>
                <Image
                  source={{ uri: resolveApiAssetUri(item.imageUrl) ?? undefined }}
                  style={[styles.avatar, { backgroundColor: isDark ? '#27272A' : '#FDE8E3' }]}
                  resizeMode="cover"
                  accessibilityLabel={`Foto ${item.title ?? ''}`}
                />
                <ThemedText style={[styles.personName, { color: theme.text }]} numberOfLines={1}>
                  {item.title}
                </ThemedText>
              </View>
            </View>
          ))}
        </ScrollView>
      ) : null}
      <Dots count={items.length} active={index} />
    </View>
  );
};

const styles = StyleSheet.create({
  section: { marginTop: 22 },
  heading: { fontSize: 16, fontWeight: '600', marginBottom: 10, letterSpacing: 0.2 },
  row: { flexDirection: 'row', gap: GAP },
  // Web: snapToInterval tidak didukung react-native-web, jadi pakai CSS scroll-snap (kartu menempel di awal)
  carousel: {
    ...Platform.select({ web: { overscrollBehaviorX: 'contain', scrollSnapType: 'x mandatory' } as any }),
  },
  snapItem: {
    ...Platform.select({ web: { scrollSnapAlign: 'start' } as any }),
  },
  aboutText: { fontSize: 14, lineHeight: 22 },
  skeletonText: { gap: 8 },
  skeletonLine: { height: 12, borderRadius: 6 },
  skeletonBanner: { width: `${NEWS_SCALE * 100}%`, aspectRatio: 2, borderRadius: 18 },
  skeletonPride: { flex: 1, aspectRatio: 4 / 5, borderRadius: 16 },
  banner: { borderRadius: 18 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 10 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  prideImage: { borderRadius: 16 },
  testiCard: { borderWidth: 1, borderRadius: 20, padding: 18, gap: 10, justifyContent: 'space-between' },
  quoteMark: { fontSize: 40, lineHeight: 40, fontWeight: '800', height: 26 },
  quote: { fontSize: 14, lineHeight: 21 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  personName: { flex: 1, fontSize: 14, fontWeight: '700' },
});
