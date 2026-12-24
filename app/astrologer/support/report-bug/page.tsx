import type { Metadata } from 'next';

import { SupportEmailUs } from '@/components/support/support-pages';

export const metadata: Metadata = { title: 'Report a Bug' };

export default function SupportReportBugPage() {
  return <SupportEmailUs kind="astrologer" bug />;
}
