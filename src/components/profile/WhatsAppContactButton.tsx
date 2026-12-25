import React from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ChevronRight, MenuIconWhatsApp } from '@/components/profile/ProfileIcons';
import { ProfileMenuGroup } from '@/components/profile/ProfileMenuGroup';
import { useProfilePalette } from '@/components/profile/profilePalette';
import { SUPPORT_WHATSAPP } from '@/constants/support';
import { openExternal, whatsappUrl } from '@/features/outlet/outletUtils';

/** Tombol baris yang membuka chat WhatsApp layanan pelanggan. */
export const WhatsAppContactButton: React.FC = () => {
  const palette = useProfilePalette();
  return (
    <ProfileMenuGroup
      items={[
        {
          id: 'whatsapp',
          label: 'WhatsApp',
          icon: (color) => <MenuIconWhatsApp size={20} color={color} />,
          rightElement: (
            <View style={styles.right}>
              <ThemedText style={[styles.number, { color: palette.cardSubtext }]}>{SUPPORT_WHATSAPP}</ThemedText>
              <ChevronRight size={18} color={palette.chevronColor} />
            </View>
          ),
          onPress: () => openExternal(whatsappUrl(SUPPORT_WHATSAPP)),
        },
      ]}
    />
  );
};

const styles = StyleSheet.create({
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  number: {
    fontSize: 13,
  },
});
