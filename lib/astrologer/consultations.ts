// The astrologer's My Consultations, as the app's MyConsultationsScreen with role="astrologer" ("Chat History"):
// past sessions only, Completed and Cancelled. Upcoming bookings are on Home (the app's split; Rabin, 2026-12-05).

export type AstrologerConsultationTab = 'completed' | 'cancelled';

export const ASTROLOGER_CONSULTATION_TABS: { id: AstrologerConsultationTab; label: string }[] = [
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
];

export function astrologerConsultationTab(
  value: string | string[] | undefined | null,
): AstrologerConsultationTab {
  return value === 'cancelled' ? 'cancelled' : 'completed';
}

export function astrologerConsultationsPath(tab: AstrologerConsultationTab = 'completed'): string {
  return `/astrologer/consultations${tab === 'completed' ? '' : `?tab=${tab}`}`;
}
