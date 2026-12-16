import type { Metadata } from 'next';

import { HoroscopeList } from '@/components/horoscope-app/horoscope-list';

export const metadata: Metadata = { title: 'Horoscopes' };

/** Web app horoscope (the native app's screen). Guests keep the public /horoscope pages. */
export default function ClientHoroscopePage() {
  return <HoroscopeList />;
}
