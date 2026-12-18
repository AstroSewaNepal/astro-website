// "Book Later" on a live stream (boss, 2026-12-18; web only, the app lands on My Consultations): the viewer leaves
// the stream to book a consultation with that astrologer, and once the booking is done goes back to the stream if
// it is still on. A note in this tab's sessionStorage carries that across the booking pages and a payment's trip
// to the gateway and back.

import { livePath } from '@/lib/live/feed';

const KEY = 'live-book-later';
/** Booking, paying included, rarely takes longer; an older note is a forgotten one. */
const MAX_AGE_MS = 30 * 60 * 1000;
/** Don't hold up "booked" on a slow answer about the stream. */
const CHECK_TIMEOUT_MS = 4000;

type Note = { astrologerId: string; at: number };
type RoomsReader = { get<T>(path: string): Promise<T> };

/** Book Later was tapped on this astrologer's stream. */
export function noteBookLater(astrologerId: string): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ astrologerId, at: Date.now() } satisfies Note));
  } catch {
    // No storage (private mode): the booking just lands on My Consultations.
  }
}

/** The stream is open again (Back from the booking pages, or any visit): nothing to return to any more. */
export function clearBookLater(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}

function readNote(now: number): Note | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const note = JSON.parse(raw) as Partial<Note>;
    if (typeof note.astrologerId !== 'string' || typeof note.at !== 'number') return null;
    return now - note.at <= MAX_AGE_MS ? { astrologerId: note.astrologerId, at: note.at } : null;
  } catch {
    return null;
  }
}

/**
 * Where a finished booking goes: back to the stream it was started from when that astrologer is still live,
 * otherwise `fallback` (My Consultations). The note is used once.
 */
export async function bookedDestination(backend: RoomsReader, fallback: string): Promise<string> {
  const note = readNote(Date.now());
  if (!note) return fallback;
  clearBookLater();
  try {
    const rooms = await Promise.race([
      backend.get<{ rooms?: { astrologerId?: string }[] }>('/live/rooms/active'),
      new Promise<null>(resolve => setTimeout(() => resolve(null), CHECK_TIMEOUT_MS)),
    ]);
    const live = (rooms?.rooms ?? []).some(room => room.astrologerId === note.astrologerId);
    return live ? livePath(note.astrologerId) : fallback;
  } catch {
    return fallback;
  }
}
