import type { Metadata } from 'next';

import { KundaliForm } from '@/components/kundali-app/kundali-form';

export const metadata: Metadata = { title: 'Generate Kundali' };

/** Web app kundali (the native app's form); the result opens as a saved Astro Report. Guests keep /free-kundali. */
export default function ClientKundaliPage() {
  return <KundaliForm />;
}
