import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';

import { ThemedView } from '@/components/themed-view';
import { useProfilePalette } from '@/components/profile/profilePalette';
import { ScreenHeaderBar } from '@/components/ui/ScreenHeaderBar';
import { useCustomerLayout } from '@/hooks/use-customer-layout';

interface ProfileSubScreenProps {
  title: string;
  children: React.ReactNode;
}

/** Kerangka layar sederhana dari menu Profil: header bawaan + isi. */
export const ProfileSubScreen: React.FC<ProfileSubScreenProps> = ({ title, children }) => {
  const palette = useProfilePalette();
  const router = useRouter();
  const { width } = useCustomerLayout();
  const maxWidth = width > 768 ? 600 : '100%';

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/profile');
    }
  };

  return (
    <ThemedView style={[styles.container, { backgroundColor: palette.screenBg }]}>
      <ScreenHeaderBar title={title} onBack={handleBack} maxWidth={maxWidth} />
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.content, { maxWidth }]}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </ThemedView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 48,
  },
});
