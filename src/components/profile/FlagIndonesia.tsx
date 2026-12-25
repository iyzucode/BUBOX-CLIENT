import React from 'react';
import { StyleSheet, View } from 'react-native';

/** Bendera Indonesia. Digambar sendiri karena emoji bendera tidak tampil di Windows. */
export const FlagIndonesia: React.FC = () => (
  <View style={styles.flag}>
    <View style={styles.red} />
    <View style={styles.white} />
  </View>
);

const styles = StyleSheet.create({
  // Garis tepi abu-abu agar bagian putih tetap terlihat di atas kartu putih
  flag: {
    width: 24,
    height: 16,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: 'rgba(120, 120, 130, 0.45)',
    overflow: 'hidden',
  },
  red: {
    flex: 1,
    backgroundColor: '#CE1126',
  },
  white: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
});
