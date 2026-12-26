import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AdminIcon } from '@/components/ui/AdminIcon';
import { useTheme } from '@/hooks/use-theme';

interface ReportMessageProps {
  icon: 'lock' | 'alert' | 'checkCircle';
  title: string;
  detail?: string;
  onRetry?: () => void;
}

/** Pengganti isi layar: tidak berhak, gagal dimuat, atau belum ada data. */
export const ReportMessage: React.FC<ReportMessageProps> = ({ icon, title, detail, onRetry }) => {
  const theme = useTheme();
  const iconColor = icon === 'alert' ? theme.danger : icon === 'checkCircle' ? theme.success : theme.textSecondary;
  return (
    <View style={[styles.box, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <AdminIcon name={icon} color={iconColor} size={26} />
      <ThemedText style={[styles.title, { color: theme.text }]}>{title}</ThemedText>
      {detail ? <ThemedText style={[styles.detail, { color: theme.textSecondary }]}>{detail}</ThemedText> : null}
      {onRetry ? (
        <Pressable onPress={onRetry} style={[styles.button, { borderColor: theme.primary }]} accessibilityRole="button">
          <ThemedText style={[styles.buttonText, { color: theme.primary }]}>Coba lagi</ThemedText>
        </Pressable>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 12, padding: 40, alignItems: 'center', gap: 8 },
  title: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  detail: { fontSize: 13, textAlign: 'center' },
  button: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, height: 40, justifyContent: 'center', ...Platform.select({ web: { cursor: 'pointer' as const } }) },
  buttonText: { fontSize: 14, fontWeight: '600' },
});
