import type { Metadata } from 'next';

import { AstrologerEarnings } from '@/components/astrologer/astrologer-earnings';

export const metadata: Metadata = { title: 'My Earnings' };

export default function AstrologerEarningsPage() {
  return <AstrologerEarnings />;
}
