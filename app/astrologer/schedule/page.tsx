import type { Metadata } from 'next';

import { ManageSchedule } from '@/components/astrologer/manage-schedule';

export const metadata: Metadata = { title: 'Manage Schedule' };

export default function ManageSchedulePage() {
  return <ManageSchedule />;
}
