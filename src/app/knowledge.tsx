import React, { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { KnowledgePdfModal } from '@/components/profile/KnowledgePdfModal';
import { ChevronRight, MenuIconPdf } from '@/components/profile/ProfileIcons';
import { ProfileMenuGroup } from '@/components/profile/ProfileMenuGroup';
import { useProfilePalette } from '@/components/profile/profilePalette';
import { ProfileSubScreen } from '@/components/profile/ProfileSubScreen';
import { Brand } from '@/constants/theme';
import { formatFileSize } from '@/features/knowledge/knowledgeFile';
import { useKnowledges } from '@/features/knowledge/useKnowledge';
import { openExternal } from '@/features/outlet/outletUtils';
import type { Knowledge } from '@/types/knowledge';
import { resolveApiAssetUri } from '@/utils/apiAsset';

/** Daftar materi dari admin; PDF dibuka sebagai pop-up (web) atau lewat browser (aplikasi native). */
export default function KnowledgeScreen() {
  const palette = useProfilePalette();
  const { data, isError, refetch } = useKnowledges();
  const [opened, setOpened] = useState<{ title: string; url: string } | null>(null);

  const open = (k: Knowledge) => {
    const url = resolveApiAssetUri(k.fileUrl);
    if (Platform.OS === 'web' && url) setOpened({ title: k.title, url });
    else openExternal(url);
  };

  return (
    <ProfileSubScreen title="Pengetahuan">
      {isError ? (
        <Pressable onPress={() => refetch()} style={styles.message} accessibilityRole="button">
          <ThemedText style={[styles.messageText, { color: palette.cardSubtext }]}>Materi gagal dimuat. Ketuk untuk coba lagi.</ThemedText>
        </Pressable>
      ) : !data ? (
        <ActivityIndicator style={styles.message} color={Brand.orange} />
      ) : data.length === 0 ? (
        <ThemedText style={[styles.message, styles.messageText, { color: palette.cardSubtext }]}>Belum ada materi.</ThemedText>
      ) : (
        <ProfileMenuGroup
          items={data.map((k) => ({
            id: k.id,
            label: k.title,
            icon: (color) => <MenuIconPdf size={20} color={color} />,
            rightElement: (
              <View style={styles.right}>
                <ThemedText style={[styles.size, { color: palette.cardSubtext }]}>{formatFileSize(k.fileSize)}</ThemedText>
                <ChevronRight size={18} color={palette.chevronColor} />
              </View>
            ),
            onPress: () => open(k),
          }))}
        />
      )}
      {opened ? <KnowledgePdfModal title={opened.title} url={opened.url} onClose={() => setOpened(null)} /> : null}
    </ProfileSubScreen>
  );
}

const styles = StyleSheet.create({
  message: {
    paddingVertical: 40,
  },
  messageText: {
    fontSize: 14,
    textAlign: 'center',
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 12,
  },
  size: {
    fontSize: 13,
  },
});
