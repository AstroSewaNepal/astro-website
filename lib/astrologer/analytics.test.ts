import { describe, expect, it } from 'vitest';

import {
  type AstrologerAnalytics,
  formatRevenue,
  rangeMetrics,
  revenueShare,
  totalNet,
} from './analytics';

const totals = (count: number, net: number) => ({ count, totalGross: net, totalNet: net });
const period = (c: number, r: number, g: number, l: number) => ({
  ...totals(0, 0),
  bySource: {
    consultation: totals(2, c),
    remedy: totals(1, r),
    gift: totals(3, g),
    live: totals(0, l),
  },
});

const data: AstrologerAnalytics = {
  consultations: { daily: 0, weekly: 0, monthly: 0, yearly: 0 },
  earnings: {
    daily: period(150050, 0, 0, 0),
    weekly: period(300000, 100000, 0, 0),
    monthly: period(0, 0, 0, 0),
    yearly: period(600000, 200000, 100000, 100000),
  },
  uniqueClients: { weekly: 4, monthly: 9, yearly: 20 },
  averageRating: { monthly: 4.5, yearly: 4.25 },
  totalReviews: { monthly: 3, yearly: 12 },
};

describe('formatRevenue', () => {
  it('turns paisa into rupees with two decimals', () => {
    expect(formatRevenue(150050)).toBe('NPR 1,500.50');
    expect(formatRevenue(0)).toBe('NPR 0.00');
    expect(formatRevenue(undefined)).toBe('NPR 0.00');
  });
});

describe('rangeMetrics', () => {
  it('Day: count + revenue per source, like the app', () => {
    const m = rangeMetrics(data, 'daily');
    expect(m.map(x => x.title)).toEqual([
      'Total Consultation',
      'Consultation Revenue',
      'Remedy Orders',
      'Remedy Revenue',
      'Gifts Received',
      'Gift Revenue',
      'Live Calls',
      'Live Revenue',
    ]);
    expect(m[0].value).toBe('2');
    expect(m[1].value).toBe('NPR 1,500.50');
  });
  it('Week adds unique customers; Month and Year add ratings and reviews', () => {
    expect(
      rangeMetrics(data, 'weekly')
        .slice(8)
        .map(x => x.value),
    ).toEqual(['4']);
    expect(
      rangeMetrics(data, 'yearly')
        .slice(8)
        .map(x => x.value),
    ).toEqual(['20', '4.25', '12']);
  });
});

describe('totals', () => {
  it('adds up net earnings and shares', () => {
    expect(totalNet(data, 'yearly')).toBe(1000000);
    expect(revenueShare(data, 'yearly', 'consultation')).toBe(60);
    expect(revenueShare(data, 'monthly', 'consultation')).toBe(0);
  });
});
