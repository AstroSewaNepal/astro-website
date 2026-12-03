import { describe, expect, it } from 'vitest';

import {
  addRange,
  dayLabel,
  emptyWeek,
  endOptions,
  initialTimezone,
  rangeError,
  savePlan,
  startOptions,
  timeLabel,
  timezoneOptions,
  weekFromApi,
  weekHasErrors,
  zoneOffset,
  type Range,
  type WorkingHoursResponse,
} from './schedule';

const r = (start: string, end: string, id = `${start}-${end}`): Range => ({ id, start, end });

const saved: WorkingHoursResponse = {
  astrologerId: 'a',
  timezone: 'Asia/Kathmandu',
  schedule: [
    {
      day: 'MONDAY',
      workingHours: [
        { start: '14:00', end: '24:00' },
        { start: '08:00', end: '12:00' },
      ],
    },
    { day: 'FRIDAY', workingHours: [{ start: '09:00', end: '17:00' }] },
  ],
};

describe('labels', () => {
  it('formats days and times like the app', () => {
    expect(dayLabel('THURSDAY')).toBe('Thu');
    expect(timeLabel('00:00')).toBe('12:00 AM');
    expect(timeLabel('09:30')).toBe('9:30 AM');
    expect(timeLabel('12:00')).toBe('12:00 PM');
    expect(timeLabel('23:30')).toBe('11:30 PM');
  });
});

describe('weekFromApi', () => {
  it('sorts ranges and shows 24:00 as midnight', () => {
    const week = weekFromApi(saved);
    expect(week.MONDAY.map(x => `${x.start}-${x.end}`)).toEqual(['08:00-12:00', '14:00-00:00']);
    expect(week.SUNDAY).toEqual([]);
  });

  it('offers the device zone when none was chosen', () => {
    expect(initialTimezone('UTC', 'Asia/Tokyo')).toBe('Asia/Tokyo');
    expect(initialTimezone('', '')).toBe('Asia/Kathmandu');
    expect(initialTimezone('Europe/London', 'Asia/Tokyo')).toBe('Europe/London');
  });
});

describe('addRange', () => {
  it('starts an empty day at 9 to 6', () => {
    const res = addRange([]);
    expect('ranges' in res && res.ranges.map(x => `${x.start}-${x.end}`)).toEqual(['09:00-18:00']);
  });

  it('adds an hour after the latest range, cut at midnight', () => {
    const res = addRange([r('09:00', '18:00')]);
    expect('ranges' in res && res.ranges[1]).toMatchObject({ start: '18:00', end: '19:00' });
    const late = addRange([r('20:00', '23:30')]);
    expect('ranges' in late && late.ranges[1]).toMatchObject({ start: '23:30', end: '00:00' });
  });

  it('refuses a full day', () => {
    expect(addRange([r('00:00', '00:00')])).toEqual({
      error: 'Your schedule already covers the full day.',
    });
    expect(addRange([r('09:00', '00:00')])).toEqual({
      error: 'The last slot already ends at 12:00 AM.',
    });
  });
});

describe('options and errors', () => {
  const day = [r('08:00', '12:00', 'a'), r('14:00', '18:00', 'b')];

  it('keeps starts out of other ranges', () => {
    const starts = startOptions(day[1], day);
    expect(starts).not.toContain('09:00');
    expect(starts).toContain('12:00');
    expect(starts).toContain('14:00');
  });

  it('keeps ends before the next range', () => {
    const ends = endOptions(day[0], day);
    expect(ends[0]).toBe('08:30');
    expect(ends.at(-1)).toBe('14:00');
    expect(endOptions(day[1], day).at(-1)).toBe('00:00');
  });

  it('flags backwards and overlapping ranges', () => {
    expect(rangeError(r('10:00', '09:00'), [])).toBe('Start time must be before end time');
    expect(rangeError(r('11:00', '15:00', 'c'), [...day, r('11:00', '15:00', 'c')])).toBe(
      'This time overlaps another one',
    );
    expect(rangeError(day[0], day)).toBeNull();
    const week = { ...emptyWeek(), TUESDAY: [r('10:00', '09:00')] };
    expect(weekHasErrors(week)).toBe(true);
  });
});

describe('savePlan', () => {
  it('deletes emptied saved days and posts the rest with 24:00 for midnight', () => {
    const week = weekFromApi(saved);
    week.FRIDAY = [];
    week.SUNDAY = [r('10:00', '11:00')];
    const plan = savePlan(week, saved, 'Asia/Kathmandu');
    expect(plan.deleteDays).toEqual(['FRIDAY']);
    expect(plan.body).toEqual({
      timezone: 'Asia/Kathmandu',
      workingHours: [
        { day: 'SUNDAY', ranges: [{ start: '10:00', end: '11:00' }] },
        {
          day: 'MONDAY',
          ranges: [
            { start: '08:00', end: '12:00' },
            { start: '14:00', end: '24:00' },
          ],
        },
      ],
    });
  });

  it('only deletes when every day is cleared', () => {
    const plan = savePlan(emptyWeek(), saved, 'Asia/Kathmandu');
    expect(plan).toEqual({ deleteDays: ['MONDAY', 'FRIDAY'], body: null });
  });
});

describe('time zones', () => {
  it('labels zones with their offset', () => {
    expect(zoneOffset('Asia/Kathmandu')).toBe('+05:45');
    expect(zoneOffset('UTC')).toBe('+00:00');
    const options = timezoneOptions(
      ['Asia/Kathmandu', 'America/New_York', 'UTC'],
      ['Asia/Kathmandu'],
    );
    expect(options[0].value).toBe('America/New_York');
    expect(options.at(-1)).toEqual({
      value: 'Asia/Kathmandu',
      label: '(GMT+05:45) Kathmandu, Asia',
    });
  });
});
