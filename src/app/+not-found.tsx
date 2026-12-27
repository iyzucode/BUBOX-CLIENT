import { usePathname } from 'expo-router';

import { NotFoundScreen } from '@/components/ui/NotFoundScreen';
import { isAdminPath } from '@/features/auth/adminAccess';

export default function NotFound() {
  return <NotFoundScreen inAdminArea={isAdminPath(usePathname())} />;
}
