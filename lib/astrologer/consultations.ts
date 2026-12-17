// The astrologer's My Consultations: Completed / Cancelled sessions, plus Subscriptions (plans bought from them).
import type { PlanView } from '@/lib/booking/consultations';
import type { UserSubscription } from '@/lib/booking/subscriptions';

export type AstrologerConsultationTab = 'completed' | 'cancelled' | 'subscriptions';

export type AstrologerSessionTab = Exclude<AstrologerConsultationTab, 'subscriptions'>;

/** The astrologer's Per Session switch (main tabs: CONSULTATION_GROUPS in lib/booking/consultations). */
export const ASTROLOGER_SESSION_TABS: { id: AstrologerSessionTab; label: string }[] = [
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
];

export function astrologerConsultationTab(
  value: string | string[] | undefined | null,
): AstrologerConsultationTab {
  return value === 'cancelled' || value === 'subscriptions' ? value : 'completed';
}

export function astrologerConsultationsPath(
  tab: AstrologerConsultationTab = 'completed',
  plans: PlanView = 'active',
): string {
  if (tab === 'completed') return '/astrologer/consultations';
  const ended = tab === 'subscriptions' && plans === 'ended' ? '&plans=ended' : '';
  return `/astrologer/consultations?tab=${tab}${ended}`;
}

/** GET /consultation-subscriptions/astrologer/me: Upcoming = active plans, Completed = ended (the buyer list's rules). */
export function astrologerPlansPath(plans: PlanView): string {
  return `/consultation-subscriptions/astrologer/me?status=${plans === 'ended' ? 'Completed' : 'Upcoming'}`;
}

/** A plan bought from the astrologer: the buyer list's row plus the buyer. */
export type SoldPlan = UserSubscription & {
  userId: string;
  client?: {
    fullName?: string | null;
    profilePicture?: { url?: string | null; thumbnail?: { url?: string | null } | null } | null;
  } | null;
};

/** Where the plan stands, for the card's right side. */
export function soldPlanState(
  p: Pick<SoldPlan, 'status' | 'availableToSchedule' | 'scheduledConsultations'>,
): {
  label: string;
  tone: 'active' | 'ended';
} {
  if (p.status === 'COMPLETED') return { label: 'Used up', tone: 'ended' };
  if (p.status === 'EXPIRED') {
    // An expired plan still waiting on a booked session stays on the Active tab.
    return p.scheduledConsultations > 0
      ? { label: 'Expired · session booked', tone: 'active' }
      : { label: 'Expired', tone: 'ended' };
  }
  return { label: 'Active', tone: 'active' };
}

/** "2 sessions left to book", "1 session booked", or nothing for an ended plan. */
export function soldPlanLeft(
  p: Pick<SoldPlan, 'status' | 'availableToSchedule' | 'scheduledConsultations'>,
): string | null {
  const parts: string[] = [];
  if (p.status === 'ACTIVE' && p.availableToSchedule > 0) {
    parts.push(
      `${p.availableToSchedule} ${p.availableToSchedule === 1 ? 'session' : 'sessions'} left to book`,
    );
  }
  if (p.scheduledConsultations > 0) {
    parts.push(`${p.scheduledConsultations} booked`);
  }
  return parts.length ? parts.join(' · ') : null;
}
