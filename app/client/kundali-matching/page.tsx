import type { Metadata } from 'next';

import { MatchForm } from '@/components/kundali-app/match-form';

export const metadata: Metadata = { title: 'Kundali Matchmaking' };

/** Web app matchmaking (the native app's form); the result opens as a saved Astro Report. Guests keep /kundali-matching. */
export default function ClientKundaliMatchingPage() {
  return <MatchForm />;
}
