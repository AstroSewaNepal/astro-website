'use client';

import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { FREE_CHAT_STATUS_KEY } from '@/lib/booking/free-chat';
import { BOOKINGS_CHANGED_EVENT } from '@/lib/notifications/list';

/** Booking lists a page may hold: My Consultations (both sides), the ringer's watch list, astrologer Home's upcoming. */
const BOOKING_KEYS = [['consultations'], ['astrologer', 'upcoming-bookings'], FREE_CHAT_STATUS_KEY];

/**
 * Re-reads this page's bookings when booking news arrives (a reschedule, a cancellation, a new booking), so Home and
 * the lists show it without a reload (Rabin, 2026-12-06). Call it where the page's QueryClient is.
 */
export function useRefreshOnBookingNews() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const refresh = () => {
      for (const queryKey of BOOKING_KEYS) void queryClient.invalidateQueries({ queryKey });
    };
    window.addEventListener(BOOKINGS_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(BOOKINGS_CHANGED_EVENT, refresh);
  }, [queryClient]);
}
