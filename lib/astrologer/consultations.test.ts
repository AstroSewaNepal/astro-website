import { describe, expect, it } from 'vitest';

import {
  astrologerConsultationTab,
  astrologerConsultationsPath,
  astrologerPlansPath,
  soldPlanLeft,
  soldPlanState,
} from './consultations';
import { searchPath } from '@/lib/booking/consultations';

describe('astrologer consultations', () => {
  it('opens on Upcoming unless the URL asks for another tab', () => {
    expect(astrologerConsultationTab(undefined)).toBe('upcoming');
    expect(astrologerConsultationTab('upcoming')).toBe('upcoming');
    expect(astrologerConsultationTab('completed')).toBe('completed');
    expect(astrologerConsultationTab('subscriptions')).toBe('subscriptions');
    // The old Cancelled tab is gone: its links open the first tab.
    expect(astrologerConsultationTab('cancelled')).toBe('upcoming');
  });

  it('keeps the tab in the URL', () => {
    expect(astrologerConsultationsPath()).toBe('/astrologer/consultations');
    expect(astrologerConsultationsPath('completed')).toBe(
      '/astrologer/consultations?tab=completed',
    );
  });

  it("asks the backend for the tab's status", () => {
    const path = searchPath('a1', {
      tab: 'completed',
      page: 2,
      search: '',
      sort: 'start_time_desc',
    });
    const q = new URL(path, 'http://x').searchParams;
    expect(q.get('status')).toBe('Completed');
    expect(q.get('page')).toBe('2');
    expect(q.get('sortOrder')).toBe('DESC');
  });
});

describe('astrologer subscriptions tab', () => {
  it('keeps the Active / Ended switch in the URL', () => {
    expect(astrologerConsultationsPath('subscriptions')).toBe(
      '/astrologer/consultations?tab=subscriptions',
    );
    expect(astrologerConsultationsPath('subscriptions', 'ended')).toBe(
      '/astrologer/consultations?tab=subscriptions&plans=ended',
    );
    expect(astrologerConsultationsPath('completed', 'ended')).toBe(
      '/astrologer/consultations?tab=completed',
    );
  });

  it("asks for the astrologer's own plans with the buyer list's filters", () => {
    expect(astrologerPlansPath('active')).toBe(
      '/consultation-subscriptions/astrologer/me?status=Upcoming',
    );
    expect(astrologerPlansPath('ended')).toBe(
      '/consultation-subscriptions/astrologer/me?status=Completed',
    );
  });

  it('says where a plan stands', () => {
    const p = (status: 'ACTIVE' | 'COMPLETED' | 'EXPIRED', left: number, booked: number) => ({
      status,
      availableToSchedule: left,
      scheduledConsultations: booked,
    });
    expect(soldPlanState(p('ACTIVE', 2, 1))).toEqual({ label: 'Active', tone: 'active' });
    expect(soldPlanState(p('COMPLETED', 0, 0))).toEqual({ label: 'Used up', tone: 'ended' });
    expect(soldPlanState(p('EXPIRED', 1, 1)).tone).toBe('active');
    expect(soldPlanState(p('EXPIRED', 1, 0))).toEqual({ label: 'Expired', tone: 'ended' });
    expect(soldPlanLeft(p('ACTIVE', 2, 1))).toBe('2 sessions left to book · 1 booked');
    expect(soldPlanLeft(p('ACTIVE', 1, 0))).toBe('1 session left to book');
    expect(soldPlanLeft(p('EXPIRED', 2, 0))).toBeNull();
  });
});
