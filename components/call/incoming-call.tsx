'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { Phone, PhoneOff, Video } from 'lucide-react';

import { useCalls } from '@/components/call/call-provider';
import { useBackendClient } from '@/hooks/use-backend-client';
import { useRefreshOnBookingNews } from '@/hooks/use-booking-news';
import { subscribeIncomingCalls, watchSessionCalls } from '@/hooks/use-unread-notifications';
import type { PrivateKind } from '@/lib/account/nav';
import { QueryProvider } from '@/providers/query-provider';
import {
  INCOMING_CALL_EVENT,
  RING_MS,
  announceRingHandled,
  joinCallPath,
  onRingHandled,
  sessionWatch,
  type IncomingCall,
} from '@/lib/call/incoming';

/** The app's ringtone (ap assets/sounds/incoming_call.wav as MP3), looped while ringing. */
const RINGTONE = '/sounds/incoming-call.mp3';
/** Upcoming bookings are read this often to know when a session is on (and the 10 s call check runs). */
const BOOKINGS_REFRESH_MS = 5 * 60_000;
const VIBRATE = [800, 400, 800, 400, 800];

type Window = { scheduledStartAt: string; scheduledEndAt: string; status?: string };

/**
 * "Incoming call" on any page while this person is logged in (doc 17 step 4), for clients and astrologers: a card
 * with the ringtone, Join and Decline, for 30 s like the app's ring. Join opens the booking's chat, which starts the
 * call; Decline quiets it. Answering or declining in one tab stops the ring in this browser's other tabs too
 * (2026-12-07: a second tab kept ringing after Join in the chat tab). Rings come from the notifications (after a web push, every 10 s while one of
 * this person's sessions is on) and from the chat page's socket (INCOMING_CALL_EVENT).
 * Mounted beside the header bell (whose notification checks it shares); rendered into <body> like the toasts.
 * The header sits above the page areas' query clients, so the ringer brings its own (like session-review.tsx); its
 * bookings list therefore refreshes on its own 5-minute clock, not when a page changes a booking.
 */
export function IncomingCallRinger(props: { kind: PrivateKind }) {
  return (
    <QueryProvider>
      <Ringer {...props} />
    </QueryProvider>
  );
}

function Ringer({ kind }: { kind: PrivateKind }) {
  const router = useRouter();
  const backend = useBackendClient();
  // Booking news (a reschedule, cancellation, new booking) refreshes the bookings shown here.
  useRefreshOnBookingNews();
  const { data: session } = useSession();
  const userId = session?.user?.id;
  const { activeBookingId } = useCalls();
  const [ring, setRing] = useState<IncomingCall | null>(null);
  const [mounted, setMounted] = useState(false);

  // Sessions coming up: the 10 s call check runs only while one is on (or about to start).
  const bookings = useQuery({
    queryKey: ['consultations', 'ring-watch', userId],
    queryFn: () =>
      backend.get<Window[]>(
        `/connection-schedule-search/${encodeURIComponent(userId ?? '')}?status=Upcoming&sortBy=scheduledStartAt&sortOrder=ASC&page=1&limit=5`,
      ),
    enabled: !!userId,
    refetchInterval: BOOKINGS_REFRESH_MS,
    staleTime: 60_000,
  });
  const [now, setNow] = useState(() => Date.now());
  const watched = Array.isArray(bookings.data) ? bookings.data : [];
  const watch = sessionWatch(watched, now);
  useEffect(() => {
    // From the real clock: after the bookings are read again, the last `now` can be long gone, which made the wait
    // too long (the same slip that ended chats late).
    const next = sessionWatch(watched, Date.now()).nextChange;
    if (next === null) return;
    const timer = window.setTimeout(() => setNow(Date.now()), next + 50);
    return () => window.clearTimeout(timer);
    // watched is re-made from bookings.data each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookings.data, now]);
  useEffect(() => {
    watchSessionCalls(watch.on);
    return () => watchSessionCalls(false);
  }, [watch.on]);

  // A new ring replaces nothing while one for the same booking is showing (the socket and the notification often
  // report the same call); the keys of rings already shown never ring again.
  const shown = useRef(new Set<string>());
  const offer = useCallback((call: IncomingCall) => {
    if (shown.current.has(call.key) || Date.now() - call.at > RING_MS) return;
    shown.current.add(call.key);
    setRing(current => (current && current.bookingId === call.bookingId ? current : call));
  }, []);
  useEffect(() => {
    // Portals need <body>, which only exists after hydration.

    setMounted(true);
    const stop = subscribeIncomingCalls(offer);
    const onEvent = (event: Event) => {
      const call = (event as CustomEvent<IncomingCall>).detail;
      if (call?.key && call.bookingId) offer(call);
    };
    window.addEventListener(INCOMING_CALL_EVENT, onEvent);
    return () => {
      stop();
      window.removeEventListener(INCOMING_CALL_EVENT, onEvent);
    };
  }, [offer]);

  // Over after 30 s, once this tab has the call open, or once another tab answered or declined it.
  const answeredHere = !!ring && activeBookingId === ring.bookingId;
  // Cleared, not just hidden: a call closed within the 30 s must not bring the ring back.
  if (answeredHere) setRing(null);
  useEffect(() => {
    if (activeBookingId) announceRingHandled(activeBookingId);
  }, [activeBookingId]);
  useEffect(
    () =>
      onRingHandled(bookingId =>
        setRing(current => (current?.bookingId === bookingId ? null : current)),
      ),
    [],
  );
  useEffect(() => {
    if (!ring) return;
    const timer = window.setTimeout(
      () => setRing(null),
      Math.max(0, ring.at + RING_MS - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [ring]);
  const showing = ring && !answeredHere ? ring : null;

  // The ringtone (and a buzz on Android phones) while the card shows. A browser that blocks sound before the person
  // has touched the page still shows the card.
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (!showing) return;
    audio.current ??= new Audio(RINGTONE);
    const tone = audio.current;
    tone.loop = true;
    tone.currentTime = 0;
    void tone.play().catch(() => {});
    navigator.vibrate?.(VIBRATE);
    return () => {
      tone.pause();
      navigator.vibrate?.(0);
    };
  }, [showing]);

  if (!mounted || !showing) return null;
  const video = showing.callType === 'video';
  const who = showing.name || (kind === 'astrologer' ? 'Your client' : 'Your astrologer');
  const join = () => {
    setRing(null);
    router.push(joinCallPath(showing, kind));
  };

  return createPortal(
    <div
      role="alertdialog"
      aria-live="assertive"
      aria-label={`Incoming ${video ? 'video' : 'voice'} call from ${who}`}
      className="fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-[80] mx-auto max-w-sm rounded-2xl border border-[#e8ddd0] bg-[#F8F3DF] p-4 font-app shadow-[0_8px_28px_rgba(92,56,23,0.25)] lg:inset-x-auto lg:bottom-6 lg:right-6 lg:top-auto lg:w-[360px]"
    >
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#efe4d2] text-[#720A0B]">
          {showing.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={showing.photo} alt="" className="h-full w-full object-cover" />
          ) : video ? (
            <Video className="h-6 w-6 animate-pulse" aria-hidden />
          ) : (
            <Phone className="h-6 w-6 animate-pulse" aria-hidden />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-semibold text-[#611508]">{who}</p>
          <p className="text-[14px] text-[#3b3b3b]">Incoming {video ? 'video' : 'voice'} call</p>
        </div>
      </div>
      <div className="mt-4 flex gap-3">
        <button
          type="button"
          onClick={() => {
            setRing(null);
            announceRingHandled(showing.bookingId);
          }}
          className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#FF3B3B] text-[15px] font-semibold text-[#F8F3DF] hover:bg-[#e53434] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#611508]"
        >
          <PhoneOff className="h-5 w-5" aria-hidden />
          Decline
        </button>
        <button
          type="button"
          onClick={join}
          className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#15B763] text-[15px] font-semibold text-white hover:bg-[#119a53] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#611508]"
        >
          {video ? (
            <Video className="h-5 w-5" aria-hidden />
          ) : (
            <Phone className="h-5 w-5" aria-hidden />
          )}
          Join
        </button>
      </div>
    </div>,
    document.body,
  );
}
