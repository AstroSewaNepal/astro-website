// My Earnings (doc 20): the app's AstrologerEarnings screen (ap src/screens/AstrologerRole/Tabs/AstrologerEarnings).
// GET /subscriptions/astrologer/:id/earnings(/summary). Both routes send their DTO as the body (no { success, data }),
// so they go through `backend.bare`. Amounts are in paisa.

export type EarningSource = 'consultation' | 'live_call' | 'gift' | 'remedy';
/** The list filter: the route takes `live` for live calls (not `live_call`). */
export type EarningFilter = 'all' | 'consultation' | 'remedy' | 'gift' | 'live';

export type Earning = {
  id: string;
  connectionScheduleId?: string | null;
  liveQueueId?: string | null;
  earningSource?: string;
  paymentId: string;
  grossAmount: number;
  commissionPercentage: number;
  commissionAmount: number;
  netAmount: number;
  currency: string;
  status: string;
  updatedAt: string;
  clientDisplayName?: string;
  sourceTitle?: string | null;
  sourceDescription?: string | null;
  /** Only remedy earnings: "owner" | "recommender" | "blended". */
  remedyEarningRole?: string | null;
};

export type EarningsPage = { earnings: Earning[]; total: number };

type Totals = { count: number; totalGross: number; totalCommission: number; totalNet: number };
export type EarningsSummary = {
  byStatus: (Totals & { status: string })[];
  bySource: (Totals & { source: string })[];
  totals: { totalNet: number; withdrawnNet: number; pendingNet: number };
};

/** The app's filter sheet (TRANSACTION_FILTER_OPTIONS). */
export const EARNING_FILTERS: { id: EarningFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'consultation', label: 'Consultations' },
  { id: 'remedy', label: 'Remedies' },
  { id: 'gift', label: 'Gifts' },
  { id: 'live', label: 'Live Calls' },
];

/**
 * The app's EARNING_STATUS_OPTIONS (the backend's EarningStatus values), plus 'All': the app has no way back to
 * "any status" except Reset.
 */
export const EARNING_STATUSES: { id: string; label: string }[] = [
  { id: '', label: 'All' },
  { id: 'Pending', label: 'Pending' },
  { id: 'Completed', label: 'Completed' },
  { id: 'Paid Out', label: 'Paid Out' },
  { id: 'Adjusted', label: 'Adjusted' },
];

export const EARNINGS_PAGE_LIMIT = 15;

export const earningsKey = (astrologerId: string) =>
  ['astrologer', 'earnings', astrologerId] as const;

export type EarningsQuery = {
  skip: number;
  filter: EarningFilter;
  search: string;
  status: string;
  /** yyyy-mm-dd, the viewer's own calendar days. */
  from: string;
  to: string;
  /** Whole rupees, as typed. */
  min: string;
  max: string;
};

/**
 * The route filters on the booking time with `$gte startDate` / `$lte endDate`. The app sends bare dates, so its To
 * date stops at midnight UTC at the start of that day; we send the viewer's whole days instead.
 */
export function earningsPath(astrologerId: string, q: EarningsQuery): string {
  const params = new URLSearchParams({ skip: String(q.skip), limit: String(EARNINGS_PAGE_LIMIT) });
  if (q.search) params.set('search', q.search);
  if (q.filter !== 'all') params.set('source', q.filter);
  if (q.status) params.set('status', q.status);
  const from = dayEdge(q.from, 'start');
  const to = dayEdge(q.to, 'end');
  if (from) params.set('startDate', from);
  if (to) params.set('endDate', to);
  const min = rupeesToPaisa(q.min);
  const max = rupeesToPaisa(q.max);
  if (min !== null) params.set('minAmount', String(min));
  if (max !== null) params.set('maxAmount', String(max));
  return `/subscriptions/astrologer/${encodeURIComponent(astrologerId)}/earnings?${params.toString()}`;
}

export const earningsSummaryPath = (astrologerId: string) =>
  `/subscriptions/astrologer/${encodeURIComponent(astrologerId)}/earnings/summary`;

function dayEdge(day: string, edge: 'start' | 'end'): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const d = new Date(`${day}T${edge === 'start' ? '00:00:00.000' : '23:59:59.999'}`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function rupeesToPaisa(value: string): number | null {
  const digits = value.replace(/\D/g, '');
  return digits ? Number(digits) * 100 : null;
}

/**
 * The route answers a stranger's id with 200 `{ message, statusCode: 403 }` instead of an error, so a body without
 * the expected list counts as a failure here.
 */
export function checkEarningsPage(body: unknown): EarningsPage {
  const page = body as Partial<EarningsPage> | null;
  if (!page || !Array.isArray(page.earnings)) throw new Error('Could not load your earnings');
  return { earnings: page.earnings, total: Number(page.total) || 0 };
}

export function checkEarningsSummary(body: unknown): EarningsSummary {
  const s = body as Partial<EarningsSummary> | null;
  if (!s || !s.totals || !Array.isArray(s.bySource))
    throw new Error('Could not load your earnings');
  return {
    byStatus: Array.isArray(s.byStatus) ? s.byStatus : [],
    bySource: s.bySource,
    totals: s.totals,
  };
}

/** The app's paging: skip = rows loaded so far, until the total is reached. */
export function nextEarningsSkip(pages: EarningsPage[]): number | undefined {
  const loaded = pages.reduce((sum, p) => sum + p.earnings.length, 0);
  const total = pages[pages.length - 1]?.total ?? 0;
  const lastEmpty = (pages[pages.length - 1]?.earnings.length ?? 0) === 0;
  return loaded < total && !lastEmpty ? loaded : undefined;
}

/** "1,234.50 NPR", the app's format (paisa -> rupees, two decimals). */
export function earningAmount(paisa: number, currency = 'NPR'): string {
  const value = (Number(paisa) || 0) / 100;
  return `${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

export const SOURCE_LABEL: Record<EarningSource, string> = {
  consultation: 'Consultation',
  live_call: 'Live Call',
  gift: 'Gift',
  remedy: 'Remedy',
};

/** The app's summary order. */
export const SOURCE_ORDER: EarningSource[] = ['consultation', 'live_call', 'gift', 'remedy'];

/** Old live-call rows have no earningSource but a liveQueueId (the app's resolveSourceTag). */
export function earningSource(e: Pick<Earning, 'earningSource' | 'liveQueueId'>): EarningSource {
  const s = e.earningSource as EarningSource | undefined;
  if (s && s in SOURCE_LABEL) return s;
  return e.liveQueueId ? 'live_call' : 'consultation';
}

export type EarningStatusKey = 'completed' | 'paid out' | 'adjusted' | 'pending';

/** Unknown statuses show as pending, like the app. */
export function earningStatus(status: string): EarningStatusKey {
  const key = String(status ?? '').toLowerCase();
  return key === 'completed' || key === 'paid out' || key === 'adjusted' ? key : 'pending';
}

/** Summary rows with at least one earning, in the app's order. */
export function sourceRows(summary: EarningsSummary) {
  return SOURCE_ORDER.map(source => ({
    source,
    label: SOURCE_LABEL[source],
    data: summary.bySource.find(s => s.source === source),
  })).filter(
    (r): r is { source: EarningSource; label: string; data: EarningsSummary['bySource'][number] } =>
      !!r.data && r.data.count > 0,
  );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DESCRIPTION_TIME = /\b([A-Za-z]{3})\s+(\d{1,2}),\s+(\d{4}),\s+(\d{1,2}):(\d{2})\s(AM|PM)\b/;

/**
 * The card's date, as the app: the time written in the description ("Paid booking on Dec 13, 2026, 10:00 AM", the
 * backend writes it in the booking's own time zone) turned into "13 Dec 2026, 10:00 AM"; otherwise the row's last
 * update in the viewer's time zone.
 */
export function earningTime(e: Pick<Earning, 'sourceDescription' | 'updatedAt'>): string {
  const m = e.sourceDescription?.match(DESCRIPTION_TIME);
  if (m && MONTHS.includes(m[1])) {
    return `${m[2].padStart(2, '0')} ${m[1]} ${m[3]}, ${Number(m[4])}:${m[5]} ${m[6]}`;
  }
  const d = new Date(e.updatedAt);
  if (Number.isNaN(d.getTime())) return '';
  const date = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${date}, ${time}`;
}

/**
 * The description without the time the card already shows under Payment Date ("Paid Public Video Call on Dec 10,
 * 2026, 01:48 PM (Asia/Kathmandu)" -> "Paid Public Video Call"), and the time zone it was written in, shown under the
 * date. Descriptions without a time come back whole. The app still shows the long text.
 */
export function earningDetail(e: Pick<Earning, 'sourceDescription'>): {
  text: string;
  zone: string | null;
} {
  const full = e.sourceDescription?.trim() ?? '';
  const m = full.match(
    /^(.*?)\s+on\s+[A-Za-z]{3}\s+\d{1,2},\s+\d{4},\s+\d{1,2}:\d{2}\s(?:AM|PM)(?:\s+\(([^)]+)\))?\s*$/,
  );
  if (!m || !m[1].trim()) return { text: full || 'No description', zone: null };
  return { text: m[1].trim(), zone: m[2]?.trim() || null };
}

/** The expanded card's three lines; a recommender's remedy commission uses the app's other wording. */
export function payoutBreakdown(e: Earning) {
  const recommender = e.earningSource === 'remedy' && e.remedyEarningRole === 'recommender';
  const pct = Number(e.commissionPercentage) || 0;
  return {
    grossLabel: recommender ? 'Order amount' : 'Gross amount',
    feeLabel: recommender ? `Platform's share (${pct}%)` : `Platform fee (${pct}%)`,
    netLabel: recommender
      ? `Astrologer commission (${100 - pct}%)`
      : 'After commission astrologer receives',
    gross: earningAmount(e.grossAmount, e.currency),
    fee: `-${earningAmount(e.commissionAmount, e.currency)}`,
    net: earningAmount(e.netAmount, e.currency),
  };
}
