import type { Metadata } from 'next';

import { auth } from '@/auth';
import { ScheduleScreen } from '@/components/booking/schedule-screen';

export const metadata: Metadata = { title: 'Reschedule Appointment' };

type Props = { params: Promise<{ id: string }> };

/**
 * The astrologer moves one of their bookings (Home's Reschedule, as the app): the client's schedule screen on their
 * own slots. The layout already checks the login; a booking that isn't theirs shows "could not be found".
 */
export default async function AstrologerReschedulePage({ params }: Props) {
  const [{ id }, session] = await Promise.all([params, auth()]);
  const me = session?.user?.id;
  if (!me) return null;
  return (
    <ScheduleScreen
      key={id}
      astrologerId={me}
      offer={{ kind: 'reschedule', bookingId: id }}
      side="astrologer"
    />
  );
}
