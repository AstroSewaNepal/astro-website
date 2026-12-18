'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';

import { PinnedTop } from '@/components/account/paper';
import { AppSelect } from '@/components/shared/app-select';
import { PillTabs } from '@/components/booking/pill-tabs';
import { useBackendClient } from '@/hooks/use-backend-client';
import {
  ANALYTICS_KEY,
  ANALYTICS_PATH,
  type AstrologerAnalytics as Analytics,
  extraMetrics,
  formatRevenue,
  type Metric,
  type MetricIcon as MetricIconName,
  type Period,
  RANGES,
  rangeMetrics,
  revenueShare,
  SOURCES,
  totalNet,
} from '@/lib/astrologer/analytics';

import { CartIcon, StarIcon } from './analytics-icons';
import { BroadcastIcon } from './home-icons';

/** What each range covers (the backend: today and the last 7 days, this month and this year, in UTC). */
const RANGE_NOTE: Record<Period, string> = {
  daily: 'Today',
  weekly: 'Last 7 days',
  monthly: 'This month',
  yearly: 'This year',
};

const card = 'rounded-[20px] border border-app-primary-400 bg-app-secondary';

/**
 * The app's Analytics: Day / Week / Month / Year over one fetch, counts and net revenue per earning source, plus
 * customers and ratings for the longer ranges. Phones copy the app's card grid; desktop adds an earnings headline and
 * one card per source with its share of the earnings.
 */
// NPR only until earnings come in other currencies; USD / INR become more options here (boss, 2026-12-17).
const CURRENCIES = [{ value: 'NPR', label: 'NPR' }];

export function AstrologerAnalytics() {
  const backend = useBackendClient();
  const [period, setPeriod] = useState<Period>('daily');
  // The app's themed dropdown (boss, 2026-12-18), not the browser's.
  const [currency, setCurrency] = useState('NPR');
  const analytics = useQuery({
    queryKey: ANALYTICS_KEY,
    queryFn: () => backend.get<Analytics>(ANALYTICS_PATH),
    refetchOnWindowFocus: true,
  });

  const header = (
    <div className="flex items-center justify-between gap-3">
      <h1 className="font-raleway text-[24px] font-semibold text-primary lg:font-app lg:text-[30px] lg:font-bold lg:text-app-primary-900">
        Overview
      </h1>
      {/* A currency dropdown like the language one (boss, 2026-12-17): NPR is the only choice until earnings come
          in other currencies; USD / INR become more options here. */}
      <AppSelect
        ariaLabel="Currency"
        value={currency}
        options={CURRENCIES}
        onChange={setCurrency}
        chevronClassName="h-4 w-4 text-primary"
        className="h-[34px] rounded-full border border-app-primary-400 bg-app-secondary pl-4 pr-3 font-app text-[14px] font-semibold text-primary focus-visible:ring-2 focus-visible:ring-app-primary-400"
      />
    </div>
  );
  const tabs = (
    <PillTabs
      tabs={RANGES}
      active={period}
      onChange={setPeriod}
      label="Time range"
      splitOnDesktop
      className="lg:self-start"
    />
  );

  if (analytics.isPending) {
    return (
      <div className="flex w-full flex-col gap-4 lg:gap-6">
        <PinnedTop className="flex flex-col gap-4 pb-1">
          {header}
          {tabs}
        </PinnedTop>
        <div
          className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5"
          role="status"
          aria-label="Loading"
        >
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="h-[150px] animate-pulse rounded-[20px] bg-app-neutral-200" />
          ))}
        </div>
      </div>
    );
  }
  if (analytics.isError) {
    return (
      <div className="flex w-full flex-col gap-4">
        {header}
        <div className="py-12 text-center font-app text-[17px] text-app-primary-900">
          <p>We could not load your analytics.</p>
          <button
            type="button"
            onClick={() => void analytics.refetch()}
            className="mt-2 text-primary underline"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  const data = analytics.data;
  const extras = extraMetrics(data, period);
  return (
    <div className="flex w-full flex-col gap-4 lg:gap-6">
      {/* Phones: the title and the period tabs stay put while the cards scroll under them (boss, 2026-12-18). */}
      <PinnedTop className="flex flex-col gap-4 pb-1 lg:gap-6">
        {header}
        {tabs}
      </PinnedTop>

      {/* Phones: the app's two-column grid of cards. */}
      <ul className="grid grid-cols-2 gap-3 lg:hidden">
        {rangeMetrics(data, period).map(metric => (
          <li key={metric.id}>
            <MetricCard metric={metric} />
          </li>
        ))}
      </ul>

      {/* Desktop: the range's earnings, then one card per source. */}
      <div className="hidden flex-col gap-5 lg:flex">
        {/* One banner: the range's net earnings, and (Week+) customers, rating and reviews beside it. */}
        <section className="flex flex-wrap items-center justify-between gap-6 rounded-[22px] bg-primary px-8 py-7 text-app-secondary shadow-[0_18px_40px_-24px_rgba(63,5,6,0.8)]">
          <div className="min-w-0">
            <p className="font-app text-[15px] font-semibold text-app-accent-300">
              Net earnings · {RANGE_NOTE[period]}
            </p>
            <p className="mt-2 whitespace-nowrap font-app text-[38px] font-bold leading-none">
              {formatRevenue(totalNet(data, period))}
            </p>
            <p className="mt-2 font-app text-[14px] text-app-secondary/75">
              After commission, from consultations, remedies, gifts and live calls.
            </p>
          </div>
          {extras.length ? (
            <dl className="flex flex-wrap gap-3">
              {extras.map(metric => (
                <div
                  key={metric.id}
                  className="min-w-[132px] rounded-2xl bg-app-secondary/10 px-5 py-4 ring-1 ring-app-secondary/15"
                >
                  <dt className="font-app text-[14px] text-app-secondary/80">{metric.title}</dt>
                  <dd className="mt-1 font-app text-[28px] font-bold leading-none">
                    {metric.value}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="max-w-[260px] font-app text-[14px] text-app-secondary/75">
              Customers, ratings and reviews show for the week, month and year.
            </p>
          )}
        </section>

        <div className="grid grid-cols-2 gap-5 xl:grid-cols-4">
          {SOURCES.map(source => {
            const totals = data.earnings[period]?.bySource?.[source.id];
            const share = revenueShare(data, period, source.id);
            return (
              <section
                key={source.id}
                className={clsx(
                  card,
                  'flex flex-col gap-4 border-app-primary-100 p-6 shadow-[0_10px_26px_-20px_rgba(92,56,23,0.6)]',
                )}
              >
                <div className="flex items-center gap-3">
                  <MetricIcon icon={source.id} className="h-11 w-11" />
                  <h2 className="font-app text-[19px] font-semibold text-app-primary-900">
                    {source.name}
                  </h2>
                </div>
                <div>
                  <p className="font-app text-[26px] font-bold leading-tight text-primary">
                    {formatRevenue(totals?.totalNet)}
                  </p>
                  <p className="font-app text-[14px] text-app-neutral-600">{source.revenueTitle}</p>
                </div>
                <div className="flex items-baseline justify-between gap-3 border-t border-dashed border-app-primary-400 pt-3 font-app">
                  <span className="text-[15px] text-app-neutral-700">{source.countTitle}</span>
                  <span className="text-[20px] font-bold text-app-primary-900">
                    {totals?.count ?? 0}
                  </span>
                </div>
                <div>
                  <div
                    className="h-2 overflow-hidden rounded-full bg-app-primary-100"
                    role="img"
                    aria-label={`${share}% of earnings`}
                  >
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${share}%` }}
                    />
                  </div>
                  <p className="mt-1.5 font-app text-[13px] text-app-neutral-500">
                    {share}% of earnings
                  </p>
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** The app's AnalyticsMetricCard: icon and value on top, the title underneath. */
function MetricCard({ metric }: { metric: Metric }) {
  return (
    <div className={clsx(card, 'flex h-[150px] flex-col justify-between p-3')}>
      <div className="flex items-center justify-between gap-2">
        <MetricIcon icon={metric.icon} className="h-[42px] w-[42px] shrink-0" />
        <span className="min-w-0 break-words text-right font-raleway text-[20px] font-semibold leading-tight text-primary min-[400px]:text-[23px]">
          {metric.value}
        </span>
      </div>
      <p className="font-app text-[16px] leading-[22px] text-app-dark">{metric.title}</p>
    </div>
  );
}

const IMAGE_ICONS: Partial<Record<MetricIconName, string>> = {
  consultation: '/images/astrologer-analytics/consultation.svg',
  earning: '/images/astrologer-analytics/earning.svg',
  customer: '/images/astrologer-analytics/customer.svg',
};

/** The app's icons: illustrated ones for consultations, earnings and customers; plain ones in a cream circle. */
function MetricIcon({ icon, className }: { icon: MetricIconName; className?: string }) {
  const image = IMAGE_ICONS[icon];
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element -- small static SVGs
    return <img src={image} alt="" className={clsx('rounded-full', className)} />;
  }
  const Icon = icon === 'remedy' ? CartIcon : icon === 'gift' ? StarIcon : BroadcastIcon;
  return (
    <span
      className={clsx(
        'flex items-center justify-center rounded-full bg-app-secondary text-primary ring-1 ring-app-primary-100',
        className,
      )}
    >
      <Icon className="h-1/2 w-1/2" />
    </span>
  );
}
