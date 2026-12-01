import type { Metadata } from 'next';

import { SettingsMenu } from '@/components/account/settings/settings-menu';

export const metadata: Metadata = { title: 'Settings' };

/** The app's astrologer Settings (packages, schedule, remedies, free chat, Security) + the shared rows. */
export default function AstrologerSettingsMenuPage() {
  return <SettingsMenu kind="astrologer" />;
}
