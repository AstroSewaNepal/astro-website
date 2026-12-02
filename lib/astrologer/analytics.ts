// Astrologer Analytics, as the app's AstrologerAnalyticsScreen (ap src/screens/AstrologerRole/Tabs/AstrologerAnalytics).

export type EarningSource = 'consultation' | 'remedy' | 'gift' | 'live';

type SourceTotals = { count: number; totalGross: number; totalNet: number };

type PeriodEarnings = SourceTotals & { bySource: Record<EarningSource, SourceTotals> };

/** GET /analytics/astrologer. Amounts are in paisa. */
export type AstrologerAnalytics = {
  consultations: Record<Period, number>;
  earnings: Record<Period, PeriodEarnings>;
  uniqueClients: { weekly: number; monthly: number; yearly: number };
  averageRating: { monthly: number; yearly: number };
  totalReviews: { monthly: number; yearly: number };
};

export const ANALYTICS_PATH = '/analytics/astrologer';
export const ANALYTICS_KEY = ['astrologer', 'analytics'] as const;

export type Period = 'daily' | 'weekly' | 'monthly' | 'yearly';

export const RANGES: { id: Period; label: string }[] = [
  { id: 'daily', label: 'Day' },
  { id: 'weekly', label: 'Week' },
  { id: 'monthly', label: 'Month' },
  { id: 'yearly', label: 'Year' },
];

/** "NPR 1,234.50" from paisa (the app shows two decimals). */
export function formatRevenue(paisa: number | null | undefined): string {
  const rupees = (Number(paisa) || 0) / 100;
  return `NPR ${rupees.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export const SOURCES: {
  id: EarningSource;
  name: string;
  countTitle: string;
  revenueTitle: string;
}[] = [
  {
    id: 'consultation',
    name: 'Consultations',
    countTitle: 'Total Consultation',
    revenueTitle: 'Consultation Revenue',
  },
  { id: 'remedy', name: 'Remedies', countTitle: 'Remedy Orders', revenueTitle: 'Remedy Revenue' },
  { id: 'gift', name: 'Gifts', countTitle: 'Gifts Received', revenueTitle: 'Gift Revenue' },
  { id: 'live', name: 'Live', countTitle: 'Live Calls', revenueTitle: 'Live Revenue' },
];

export type MetricIcon = EarningSource | 'earning' | 'customer';

export type Metric = { id: string; icon: MetricIcon; value: string; title: string };

/**
 * The app's cards for one range, in its order: each source's count then its net revenue; Week adds unique customers,
 * Month and Year also the average rating and the number of reviews.
 */
export function rangeMetrics(data: AstrologerAnalytics, period: Period): Metric[] {
  const bySource = data.earnings[period]?.bySource;
  const metrics: Metric[] = SOURCES.flatMap(source => {
    const totals = bySource?.[source.id];
    return [
      {
        id: `${source.id}-count`,
        icon: source.id,
        value: String(totals?.count ?? 0),
        title: source.countTitle,
      },
      {
        id: `${source.id}-revenue`,
        icon: 'earning' as const,
        value: formatRevenue(totals?.totalNet),
        title: source.revenueTitle,
      },
    ];
  });
  return [...metrics, ...extraMetrics(data, period)];
}

/** Unique customers (Week+), average rating and reviews (Month+). */
export function extraMetrics(data: AstrologerAnalytics, period: Period): Metric[] {
  if (period === 'daily') return [];
  const customers: Metric = {
    id: 'unique-customers',
    icon: 'customer',
    value: String(data.uniqueClients?.[period] ?? 0),
    title: 'Unique Customers',
  };
  if (period === 'weekly') return [customers];
  return [
    customers,
    {
      id: 'average-rating',
      icon: 'customer',
      value: String(data.averageRating?.[period] ?? 0),
      title: 'Average Ratings',
    },
    {
      id: 'total-reviews',
      icon: 'customer',
      value: String(data.totalReviews?.[period] ?? 0),
      title: 'Total Reviews',
    },
  ];
}

/** Desktop: each source's share of the range's net earnings, 0-100 (0 when nothing was earned). */
export function revenueShare(
  data: AstrologerAnalytics,
  period: Period,
  source: EarningSource,
): number {
  const total = SOURCES.reduce(
    (sum, s) => sum + (data.earnings[period]?.bySource?.[s.id]?.totalNet ?? 0),
    0,
  );
  if (total <= 0) return 0;
  return Math.round(((data.earnings[period]?.bySource?.[source]?.totalNet ?? 0) / total) * 100);
}

/** Desktop headline: the range's net earnings over all sources (same numbers as the cards, added up). */
export function totalNet(data: AstrologerAnalytics, period: Period): number {
  return SOURCES.reduce(
    (sum, s) => sum + (data.earnings[period]?.bySource?.[s.id]?.totalNet ?? 0),
    0,
  );
}
