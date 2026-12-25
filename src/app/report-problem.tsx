import React from 'react';

import { ProfileSubScreen } from '@/components/profile/ProfileSubScreen';
import { WhatsAppContactButton } from '@/components/profile/WhatsAppContactButton';

export default function ReportProblemScreen() {
  return (
    <ProfileSubScreen title="Laporkan Masalah">
      <WhatsAppContactButton />
    </ProfileSubScreen>
  );
}
