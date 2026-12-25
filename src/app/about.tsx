import React from 'react';
import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useProfilePalette } from '@/components/profile/profilePalette';
import { ProfileSubScreen } from '@/components/profile/ProfileSubScreen';

export default function AboutScreen() {
  const palette = useProfilePalette();
  return (
    <ProfileSubScreen title="Tentang Luanna">
      <ThemedText style={[styles.text, { color: palette.cardTitle }]}>
        Luanna MPASI (Luanna Bubur MPASI) adalah layanan katering dan pengantaran bubur MPASI untuk bayi usia 6 bulan ke
        atas yang berbasis di area Kulon Progo dan melayani pengiriman ke wilayah Yogyakarta.
      </ThemedText>
    </ProfileSubScreen>
  );
}

const styles = StyleSheet.create({
  text: {
    fontSize: 15,
    lineHeight: 24,
  },
});
