import { describe, expect, it } from 'vitest';

import {
  bookingChip,
  bookingLines,
  canTurnOnBooking,
  setupLinks,
  clientShown,
  upcomingBookingsPath,
  type AstrologerBooking,
} from './home';

const booking = (over: Partial<AstrologerBooking> = {}): AstrologerBooking => ({
  _id: 'b1',
  astrologerId: 'a1',
  scheduledStartAt: '2026-12-02T10:00:00',
  scheduledEndAt: '2026-12-02T10:30:00',
  status: 'CONFIRMED',
  package: { consultationMinutes: 30 },
  user: {
    fullName: '  Nibar LC ',
    profilePicture: { url: 'full.jpg', thumbnail: { url: 'thumb.jpg' } },
  },
  ...over,
});

describe('canTurnOnBooking', () => {
  it('needs a package and a working day', () => {
    expect(canTurnOnBooking({ packages: [{}] }, { schedule: [{}] })).toBe(true);
    expect(canTurnOnBooking({ packages: [] }, { schedule: [{}] })).toBe(false);
    expect(canTurnOnBooking({ packages: [{}] }, { schedule: [] })).toBe(false);
    expect(canTurnOnBooking(undefined, undefined)).toBe(false);
  });
});

describe('upcomingBookingsPath', () => {
  it('asks for upcoming bookings, soonest first', () => {
    expect(upcomingBookingsPath('u 1')).toBe(
      '/connection-schedule-search/u%201?status=Upcoming&sortBy=scheduledStartAt&sortOrder=ASC',
    );
  });
});

describe('clientShown', () => {
  it('uses the thumbnail and a trimmed name', () => {
    expect(clientShown(booking())).toEqual({ name: 'Nibar LC', photo: 'thumb.jpg' });
  });
  it('falls back when the client is missing', () => {
    expect(clientShown(booking({ user: null }))).toEqual({ name: 'Client', photo: null });
  });
});

describe('bookingLines', () => {
  it('shows length, day and time like the app', () => {
    const lines = bookingLines(booking());
    expect(lines.map(l => l.icon)).toEqual(['video', 'date', 'time']);
    expect(lines[0].text).toBe('30 minutes consultation');
    expect(lines[2].text).toBe('10:00-10:30');
  });
  it('calls a free chat a chat', () => {
    const lines = bookingLines(
      booking({ isFreeConsultation: true, package: { consultationMinutes: 5 } }),
    );
    expect(lines[0]).toEqual({ icon: 'chat', text: '5 minutes chat' });
  });
});

describe('bookingChip', () => {
  it('labels free chats and plan sessions', () => {
    expect(bookingChip(booking())).toBeNull();
    expect(bookingChip(booking({ package: { packageType: 'Subscription' } }))).toBe(
      'Included in Plan',
    );
    expect(
      bookingChip(booking({ isFreeConsultation: true, package: { consultationMinutes: 5 } })),
    ).toBe('Free · 5 min');
  });
});

describe('setupLinks', () => {
  it('links only what is missing', () => {
    expect(setupLinks({ packages: [] }, { schedule: [] }).map(l => l.href)).toEqual([
      '/astrologer/packages',
      '/astrologer/schedule',
    ]);
    expect(setupLinks({ packages: [{}] }, { schedule: [] })).toEqual([
      { href: '/astrologer/schedule', label: 'Set working hours' },
    ]);
    expect(setupLinks({ packages: [{}] }, { schedule: [{}] })).toEqual([]);
  });
});
