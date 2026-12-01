import type { Metadata } from 'next';

import { AstrologerAnalytics } from '@/components/astrologer/astrologer-analytics';

export const metadata: Metadata = { title: 'Analytics' };

export default function AstrologerAnalyticsPage() {
  return <AstrologerAnalytics />;
}
