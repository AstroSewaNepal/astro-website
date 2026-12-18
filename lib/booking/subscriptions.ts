// The buyer's subscription plans in My Consultations, as the app (ap src/screens/MyConsultations).

import type { Price } from '@/lib/booking/packages';

export type SubscriptionStatus = 'ACTIVE' | 'COMPLETED' | 'EXPIRED';

/** GET /consultation-subscriptions/me and /consultation-subscriptions/:id */
export type UserSubscription = {
  id: string;
  astrologerId: string;
  astrologer?: {
    fullName?: string | null;
    profilePicture?: { url?: string | null; thumbnail?: { url?: string | null } | null } | null;
    /** Popular, Rising Star, ... (the buyer's list only). */
    tierName?: string | null;
  } | null;
  /** Latest booking between buyer and astrologer: opens their shared chat history. Null = they have no chat yet. */
  chatBookingId?: string | null;
  plan: { durationMonths: number; consultationMinutes: number; totalConsultations: number };
  totalConsultations: number;
  usedConsultations: number;
  scheduledConsultations: number;
  /** Backend-computed (total - used - scheduled): trusted as is, like the app. */
  availableToSchedule: number;
  startAt: string;
  endAt: string;
  status: SubscriptionStatus;
  amountPaid?: Price | null;
  createdAt: string;
};

/** The list's `status` filter: Upcoming = active plans (Subscription tab), Completed = used up (Completed tab). */
export type SubscriptionFilter = 'Upcoming' | 'Completed';

/** "Subscription #N" counts the buyer's plans in purchase order, the same on every tab. */
export function subscriptionNumbers(
  all: Pick<UserSubscription, 'id' | 'createdAt'>[],
): Map<string, number> {
  const sorted = [...all].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
  return new Map(sorted.map((s, i) => [s.id, i + 1]));
}

export type PlanAction =
  | { kind: 'schedule'; label: 'Start Scheduling' }
  | { kind: 'bookAgain'; label: 'Book Again' }
  | { kind: 'none'; label: 'Expired' | 'Fully used' };

/** The card's main button (the app's SubscriptionEntitlementCard). */
export function planAction(
  s: Pick<UserSubscription, 'status' | 'availableToSchedule'>,
): PlanAction {
  if (s.status === 'COMPLETED') return { kind: 'bookAgain', label: 'Book Again' };
  if (s.status === 'EXPIRED') return { kind: 'none', label: 'Expired' };
  if (s.availableToSchedule <= 0) return { kind: 'none', label: 'Fully used' };
  return { kind: 'schedule', label: 'Start Scheduling' };
}

export function canBookFromPlan(
  s: Pick<UserSubscription, 'status' | 'availableToSchedule'>,
): boolean {
  return planAction(s).kind === 'schedule';
}

/** "06 Nov 2026" in the browser's zone (the app's formatDateWithTimeZone "dd MMM yyyy"). */
export function shortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** "NPR 10200 / paid" (the app rounds the amount); "Free" for a plan that cost nothing. */
export function paidLabel(amount: Price | null | undefined): string {
  if (!amount) return '';
  return amount.value === 0 ? 'Free' : `${amount.currency} ${Math.round(amount.value)} / paid`;
}

/** The Subscriptions tab's own sort (boss, 2026-12-18: the filter button there too). Plans are loaded whole. */
export type PlanSort = 'newest' | 'oldest' | 'ends_soonest' | 'name_asc' | 'name_desc';

export const PLAN_SORT_OPTIONS: { id: PlanSort; label: string }[] = [
  { id: 'newest', label: 'Bought: Newest First' },
  { id: 'oldest', label: 'Bought: Oldest First' },
  { id: 'ends_soonest', label: 'Ends: Soonest First' },
  { id: 'name_asc', label: 'Alphabetical: A - Z' },
  { id: 'name_desc', label: 'Alphabetical: Z - A' },
];

export const PLAN_DEFAULT_SORT: PlanSort = 'newest';

/** A day as YYYY-MM-DD in the viewer's own time zone, as the sheet's date range is typed. */
const localDay = (iso: string) => new Date(iso).toLocaleDateString('en-CA');

/**
 * The plans in the chosen order, kept to those bought between `from` and `to` (days, both included; '' = open).
 * `nameOf` is the other party (the astrologer for a buyer, the client for an astrologer).
 */
export function arrangePlans<P extends Pick<UserSubscription, 'createdAt' | 'endAt'>>(
  plans: P[],
  filter: { sort: PlanSort; from: string; to: string },
  nameOf: (plan: P) => string,
): P[] {
  const kept = plans.filter(p => {
    const day = localDay(p.createdAt);
    return (!filter.from || day >= filter.from) && (!filter.to || day <= filter.to);
  });
  const time = (iso: string) => new Date(iso).getTime();
  const byName = (a: P, b: P) => nameOf(a).localeCompare(nameOf(b), undefined, { sensitivity: 'base' });
  const order: Record<PlanSort, (a: P, b: P) => number> = {
    newest: (a, b) => time(b.createdAt) - time(a.createdAt),
    oldest: (a, b) => time(a.createdAt) - time(b.createdAt),
    ends_soonest: (a, b) => time(a.endAt) - time(b.endAt),
    name_asc: byName,
    name_desc: (a, b) => byName(b, a),
  };
  return [...kept].sort(order[filter.sort]);
}
