import React from 'react';

import { FlagIndonesia } from '@/components/profile/FlagIndonesia';
import { MenuIconCheck } from '@/components/profile/ProfileIcons';
import { ProfileMenuGroup } from '@/components/profile/ProfileMenuGroup';
import { ProfileSubScreen } from '@/components/profile/ProfileSubScreen';
import { Brand } from '@/constants/theme';

/** Baru satu pilihan bahasa, jadi barisnya hanya menandai bahasa yang aktif. */
export default function LanguageScreen() {
  return (
    <ProfileSubScreen title="Bahasa">
      <ProfileMenuGroup
        items={[
          {
            id: 'id',
            label: 'Bahasa Indonesia',
            icon: () => <FlagIndonesia />,
            rightElement: <MenuIconCheck size={20} color={Brand.orange} />,
          },
        ]}
      />
    </ProfileSubScreen>
  );
}
