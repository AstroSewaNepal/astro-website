import { describe, expect, it } from 'vitest';

import {
  type Earning,
  checkEarningsPage,
  checkEarningsSummary,
  earningAmount,
  earningDetail,
  earningSource,
  earningStatus,
  earningTime,
  earningsPath,
  nextEarningsSkip,
  payoutBreakdown,
  sourceRows,
} from './earnings';

const base = {
  skip: 0,
  filter: 'all' as const,
  search: '',
  status: '',
  from: '',
  to: '',
  min: '',
  max: '',
};

const earning = (over: Partial<Earning> = {}): Earning => ({
  id: 'e1',
  paymentId: 'p1',
  grossAmount: 100000,
  commissionPercentage: 20,
  commissionAmount: 20000,
  netAmount: 80000,
  currency: 'NPR',
  status: 'Pending',
  updatedAt: '2026-12-13T04:15:00.000Z',
  ...over,
});

describe('earningsPath', () => {
  it('sends only paging when nothing is filtered', () => {
    expect(earningsPath('a1', base)).toBe('/subscriptions/astrologer/a1/earnings?skip=0&limit=15');
  });

  it('sends the filters the route knows, amounts in paisa', () => {
    const url = new URL(
      earningsPath('a1', {
        ...base,
        skip: 30,
        filter: 'live',
        search: 'Ram',
        status: 'Paid Out',
        min: '1,000',
        max: '5000',
      }),
      'http://x',
    );
    const q = url.searchParams;
    expect(q.get('skip')).toBe('30');
    expect(q.get('source')).toBe('live');
    expect(q.get('search')).toBe('Ram');
    expect(q.get('status')).toBe('Paid Out');
    expect(q.get('minAmount')).toBe('100000');
    expect(q.get('maxAmount')).toBe('500000');
  });

  it('covers the whole To day in the viewer time zone', () => {
    const q = new URL(
      earningsPath('a1', { ...base, from: '2026-12-01', to: '2026-12-13' }),
      'http://x',
    ).searchParams;
    expect(q.get('startDate')).toBe(new Date('2026-12-01T00:00:00.000').toISOString());
    expect(q.get('endDate')).toBe(new Date('2026-12-13T23:59:59.999').toISOString());
  });

  it('ignores a malformed date', () => {
    expect(earningsPath('a1', { ...base, from: 'soon' })).not.toContain('startDate');
  });
});

describe('response checks', () => {
  it('turns the route’s 200 forbidden body into an error', () => {
    expect(() => checkEarningsPage({ message: 'Forbidden', statusCode: 403 })).toThrow();
    expect(() => checkEarningsSummary({ message: 'Forbidden', statusCode: 403 })).toThrow();
  });

  it('keeps a good page', () => {
    expect(checkEarningsPage({ earnings: [], total: '3' })).toEqual({ earnings: [], total: 3 });
  });
});

describe('nextEarningsSkip', () => {
  it('asks for the rows after the ones loaded', () => {
    const page = (n: number, total: number) => ({
      earnings: Array.from({ length: n }, () => earning()),
      total,
    });
    expect(nextEarningsSkip([page(15, 20)])).toBe(15);
    expect(nextEarningsSkip([page(15, 20), page(5, 20)])).toBeUndefined();
    // A total that never fills (rows removed meanwhile) does not loop.
    expect(nextEarningsSkip([page(15, 20), page(0, 20)])).toBeUndefined();
  });
});

describe('display helpers', () => {
  it('formats paisa as the app', () => {
    expect(earningAmount(123450)).toBe('1,234.50 NPR');
    expect(earningAmount(0)).toBe('0.00 NPR');
  });

  it('falls back like the app for source and status', () => {
    expect(earningSource({ earningSource: 'gift' })).toBe('gift');
    expect(earningSource({ liveQueueId: 'q1' })).toBe('live_call');
    expect(earningSource({})).toBe('consultation');
    expect(earningStatus('Paid Out')).toBe('paid out');
    expect(earningStatus('Weird')).toBe('pending');
  });

  it('reads the time written in the description', () => {
    expect(
      earningTime(earning({ sourceDescription: 'Paid booking on Dec 3, 2026, 9:05 AM' })),
    ).toBe('03 Dec 2026, 9:05 AM');
    expect(earningTime(earning({ sourceDescription: null }))).toMatch(/^13 Dec 2026, /);
  });

  it('splits the time out of the description', () => {
    expect(
      earningDetail({
        sourceDescription: 'Paid Public Video Call on Dec 10, 2026, 01:48 PM (Asia/Kathmandu)',
      }),
    ).toEqual({ text: 'Paid Public Video Call', zone: 'Asia/Kathmandu' });
    expect(
      earningDetail({ sourceDescription: 'Remedy order #TRK-1 placed on Dec 9, 2026, 1:05 PM' }),
    ).toEqual({ text: 'Remedy order #TRK-1 placed', zone: null });
    expect(earningDetail({ sourceDescription: 'Rose' })).toEqual({ text: 'Rose', zone: null });
    expect(earningDetail({ sourceDescription: null })).toEqual({
      text: 'No description',
      zone: null,
    });
  });

  it('uses the recommender wording for a remedy commission', () => {
    const own = payoutBreakdown(earning());
    expect(own.feeLabel).toBe('Platform fee (20%)');
    expect(own.net).toBe('800.00 NPR');
    const rec = payoutBreakdown(
      earning({
        earningSource: 'remedy',
        remedyEarningRole: 'recommender',
        commissionPercentage: 90,
      }),
    );
    expect(rec.grossLabel).toBe('Order amount');
    expect(rec.netLabel).toBe('Astrologer commission (10%)');
    expect(rec.fee).toBe('-200.00 NPR');
  });

  it('lists sources with earnings in the app order', () => {
    const row = (source: string, count: number) => ({
      source,
      count,
      totalGross: 0,
      totalCommission: 0,
      totalNet: 0,
    });
    const rows = sourceRows({
      byStatus: [],
      bySource: [row('remedy', 1), row('gift', 0), row('consultation', 2)],
      totals: { totalNet: 0, withdrawnNet: 0, pendingNet: 0 },
    });
    expect(rows.map(r => r.source)).toEqual(['consultation', 'remedy']);
  });
});
