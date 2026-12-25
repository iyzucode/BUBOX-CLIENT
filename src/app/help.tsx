import React from 'react';

import { ProfileSubScreen } from '@/components/profile/ProfileSubScreen';
import { WhatsAppContactButton } from '@/components/profile/WhatsAppContactButton';

export default function HelpScreen() {
  return (
    <ProfileSubScreen title="Bantuan">
      <WhatsAppContactButton />
    </ProfileSubScreen>
  );
}
