import { describe, expect, it } from 'vitest';

import { astrologerConsultationTab, astrologerConsultationsPath } from './consultations';
import { searchPath } from '@/lib/booking/consultations';

describe('astrologer consultations', () => {
  it('opens on Completed unless the URL asks for Cancelled', () => {
    expect(astrologerConsultationTab(undefined)).toBe('completed');
    expect(astrologerConsultationTab('upcoming')).toBe('completed');
    expect(astrologerConsultationTab('cancelled')).toBe('cancelled');
  });

  it('keeps the tab in the URL', () => {
    expect(astrologerConsultationsPath()).toBe('/astrologer/consultations');
    expect(astrologerConsultationsPath('cancelled')).toBe(
      '/astrologer/consultations?tab=cancelled',
    );
  });

  it('asks the backend for its Canceled status', () => {
    const path = searchPath('a1', {
      tab: 'cancelled',
      page: 2,
      search: '',
      sort: 'start_time_desc',
    });
    const q = new URL(path, 'http://x').searchParams;
    expect(q.get('status')).toBe('Canceled');
    expect(q.get('page')).toBe('2');
    expect(q.get('sortOrder')).toBe('DESC');
  });
});
