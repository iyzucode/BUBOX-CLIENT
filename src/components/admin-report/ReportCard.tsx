import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

interface ReportCardProps {
  title: string;
  subtitle?: string;
  /** Kontrol di kanan judul. */
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/** Kartu bagian laporan: judul, keterangan singkat, lalu isi. */
export const ReportCard: React.FC<ReportCardProps> = ({ title, subtitle, right, style, children }) => {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }, style]}>
      <View style={styles.head}>
        <View style={styles.flex}>
          <ThemedText style={[styles.title, { color: theme.text }]}>{title}</ThemedText>
          {subtitle ? <ThemedText style={[styles.subtitle, { color: theme.textSecondary }]}>{subtitle}</ThemedText> : null}
        </View>
        {right}
      </View>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  flex: { flex: 1 },
  title: { fontSize: 16, fontWeight: '700' },
  subtitle: { fontSize: 12 },
});
