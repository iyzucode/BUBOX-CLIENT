import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

interface ReportToggleProps<T extends string> {
  label: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (value: T) => void;
}

/** Sakelar kecil dua pilihan di judul kartu laporan. */
export function ReportToggle<T extends string>({ label, value, options, onChange }: ReportToggleProps<T>) {
  const theme = useTheme();
  return (
    <View style={[styles.box, { backgroundColor: theme.backgroundElement }]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const selected = o.id === value;
        return (
          <Pressable
            key={o.id}
            onPress={() => onChange(o.id)}
            style={[styles.btn, clickable, selected && { backgroundColor: theme.card }]}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
          >
            <ThemedText style={[styles.text, { color: selected ? theme.primary : theme.textSecondary }]}>{o.label}</ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const clickable = Platform.select({ web: { cursor: 'pointer' as const } }) ?? {};

const styles = StyleSheet.create({
  box: { flexDirection: 'row', borderRadius: 9, padding: 3 },
  btn: { paddingHorizontal: 12, height: 28, justifyContent: 'center', borderRadius: 7 },
  text: { fontSize: 13, fontWeight: '600' },
});
