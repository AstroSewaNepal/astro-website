import { describe, expect, it } from 'vitest';

import {
  arrangePlans,
  canBookFromPlan,
  paidLabel,
  planAction,
  shortDate,
  subscriptionNumbers,
  type PlanSort,
} from './subscriptions';

describe('planAction', () => {
  it('follows the app card', () => {
    expect(planAction({ status: 'ACTIVE', availableToSchedule: 2 }).label).toBe('Start Scheduling');
    expect(planAction({ status: 'ACTIVE', availableToSchedule: 0 }).label).toBe('Fully used');
    expect(planAction({ status: 'EXPIRED', availableToSchedule: 3 }).label).toBe('Expired');
    expect(planAction({ status: 'COMPLETED', availableToSchedule: 0 }).kind).toBe('bookAgain');
    expect(canBookFromPlan({ status: 'ACTIVE', availableToSchedule: 1 })).toBe(true);
    expect(canBookFromPlan({ status: 'EXPIRED', availableToSchedule: 1 })).toBe(false);
  });
});

it('numbers plans in purchase order', () => {
  const n = subscriptionNumbers([
    { id: 'b', createdAt: '2026-10-02T00:00:00Z' },
    { id: 'a', createdAt: '2026-09-01T00:00:00Z' },
  ]);
  expect(n.get('a')).toBe(1);
  expect(n.get('b')).toBe(2);
});

it('formats the date and the amount paid', () => {
  expect(shortDate('2026-12-06T10:00:00Z')).toBe('06 Dec 2026');
  expect(shortDate('nope')).toBe('');
  expect(paidLabel({ currency: 'NPR', value: 10199.6 })).toBe('NPR 10200 / paid');
  expect(paidLabel(null)).toBe('');
  expect(paidLabel({ currency: 'NPR', value: 0 })).toBe('Free');
});

describe('arrangePlans', () => {
  const plans = [
    { id: 'a', name: 'Bina', createdAt: '2026-12-01T06:00:00.000Z', endAt: '2027-01-10T00:00:00.000Z' },
    { id: 'b', name: 'arun', createdAt: '2026-12-10T06:00:00.000Z', endAt: '2026-12-20T00:00:00.000Z' },
    { id: 'c', name: 'Chandra', createdAt: '2026-11-20T06:00:00.000Z', endAt: '2027-02-01T00:00:00.000Z' },
  ];
  const ids = (sort: PlanSort, from = '', to = '') =>
    arrangePlans(plans, { sort, from, to }, p => p.name).map(p => p.id);

  it('sorts by purchase date, end date and name', () => {
    expect(ids('newest')).toEqual(['b', 'a', 'c']);
    expect(ids('oldest')).toEqual(['c', 'a', 'b']);
    expect(ids('ends_soonest')).toEqual(['b', 'a', 'c']);
    expect(ids('name_asc')).toEqual(['b', 'a', 'c']);
    expect(ids('name_desc')).toEqual(['c', 'a', 'b']);
  });

  it('keeps plans bought within the days given, both ends included', () => {
    expect(ids('newest', '2026-12-01', '2026-12-10')).toEqual(['b', 'a']);
    expect(ids('newest', '2026-12-02')).toEqual(['b']);
    expect(ids('newest', '', '2026-11-30')).toEqual(['c']);
  });
});
