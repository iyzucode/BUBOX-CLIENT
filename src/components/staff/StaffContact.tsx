import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { StaffIcon, StaffIconName } from '@/components/staff/StaffIcons';
import { ThemedText } from '@/components/themed-text';
import { openExternal, whatsappUrl } from '@/features/outlet/outletUtils';
import { useTheme } from '@/hooks/use-theme';

/** Tombol WhatsApp dan Telepon berdampingan. */
export const StaffContact: React.FC<{ phone: string }> = ({ phone }) => (
  <View style={styles.row}>
    <StaffLinkButton icon="whatsapp" label="WhatsApp" onPress={() => openExternal(whatsappUrl(phone))} />
    <StaffLinkButton icon="phone" label="Telepon" onPress={() => openExternal(`tel:${phone.replace(/[^\d+]/g, '')}`)} />
  </View>
);

/** Tombol bergaris yang membuka aplikasi lain. */
export const StaffLinkButton: React.FC<{ icon: StaffIconName; label: string; onPress: () => void }> = ({ icon, label, onPress }) => {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.button, clickable, { borderColor: theme.border, opacity: pressed ? 0.7 : 1 }]}
      accessibilityRole="link"
      accessibilityLabel={label}
    >
      <StaffIcon name={icon} color={theme.secondary} size={18} />
      <ThemedText style={[styles.text, { color: theme.secondary }]} numberOfLines={1}>{label}</ThemedText>
    </Pressable>
  );
};

const clickable = Platform.select({ web: { cursor: 'pointer' } as object, default: {} }) as object;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  button: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderRadius: 12, paddingHorizontal: 6 },
  text: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
});
