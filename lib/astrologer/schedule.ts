// The astrologer's weekly working hours, as the app's ManageScheduleScreen
// (ap src/screens/AstrologerRole/ManageSchedule: index.tsx + components/SetTimeForDay.tsx).

export const DAYS = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
] as const;
export type Day = (typeof DAYS)[number];

/** One time range of a day, as picked: "HH:mm", 30-minute steps; an end of "00:00" means midnight (end of day). */
export type Range = { id: string; start: string; end: string };
export type WeekHours = Record<Day, Range[]>;

/** GET /astrologers/:id/working-hours */
export type WorkingHoursResponse = {
  astrologerId: string;
  timezone: string;
  schedule: { day: string; workingHours: { start: string; end: string }[] }[];
};

export const ownWorkingHoursKey = (userId: string) =>
  ['astrologer', 'own-working-hours', userId] as const;
export const workingHoursPath = (userId: string) =>
  `/astrologers/${encodeURIComponent(userId)}/working-hours`;
export const workingDayPath = (userId: string, day: Day) => `${workingHoursPath(userId)}/${day}`;

const DAY_MINUTES = 24 * 60;
const MIDNIGHT = '00:00';
const API_END_OF_DAY = '24:00';

/** "Sun", "Mon"... (the app's three-letter day labels). */
export const dayLabel = (day: Day) => day.charAt(0) + day.slice(1, 3).toLowerCase();

/** Minutes since midnight; an end of 00:00 counts as 24:00. */
export function toMinutes(time: string, isEnd = false): number {
  const [h, m] = time.split(':').map(Number);
  const total = h * 60 + m;
  return isEnd && total === 0 ? DAY_MINUTES : total;
}

function fromMinutes(minutes: number): string {
  const m = minutes % DAY_MINUTES;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Every half hour of the day, 00:00 to 23:30 (the app's generateTimeSlots(0, 24, 30)). */
export const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => fromMinutes(i * 30));

/** "9:00 AM", "12:00 AM" for midnight. */
export function timeLabel(time: string): string {
  const [h, m] = time.split(':').map(Number);
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

let nextId = 0;
const newId = () => `r${++nextId}`;

export function emptyWeek(): WeekHours {
  return Object.fromEntries(DAYS.map(d => [d, []])) as unknown as WeekHours;
}

/** Server schedule -> editable week (24:00 shown as 00:00, ranges in time order). */
export function weekFromApi(data: WorkingHoursResponse | undefined): WeekHours {
  const week = emptyWeek();
  for (const entry of data?.schedule ?? []) {
    const day = entry.day.toUpperCase() as Day;
    if (!(day in week)) continue;
    week[day] = entry.workingHours
      .map(h => ({
        id: newId(),
        start: h.start === API_END_OF_DAY ? MIDNIGHT : h.start,
        end: h.end === API_END_OF_DAY ? MIDNIGHT : h.end,
      }))
      .sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
  }
  return week;
}

/** The app treats a stored "UTC" (or none) as "not chosen yet" and offers the device's zone. */
export function initialTimezone(stored: string | undefined, deviceZone: string): string {
  return !stored || stored === 'UTC' ? deviceZone || 'Asia/Kathmandu' : stored;
}

export type AddResult = { ranges: Range[] } | { error: string };

/**
 * The app's handleAddHours: an empty day gets 9 AM to 6 PM; otherwise a new hour starts where the latest range ends
 * (cut at midnight), unless the day is already full.
 */
export function addRange(ranges: Range[]): AddResult {
  if (ranges.length === 0) return { ranges: [{ id: newId(), start: '09:00', end: '18:00' }] };
  const lastEnd = Math.max(...ranges.map(r => toMinutes(r.end, true)));
  const firstStart = Math.min(...ranges.map(r => toMinutes(r.start)));
  if (firstStart === 0 && lastEnd >= DAY_MINUTES)
    return { error: 'Your schedule already covers the full day.' };
  if (lastEnd >= DAY_MINUTES) return { error: 'The last slot already ends at 12:00 AM.' };
  const end = Math.min(lastEnd + 60, DAY_MINUTES);
  return {
    ranges: [...ranges, { id: newId(), start: fromMinutes(lastEnd), end: fromMinutes(end) }],
  };
}

const isValid = (r: Range) => toMinutes(r.start) < toMinutes(r.end, true);

/** Start times a range may move to: not inside another range and not another range's start. */
export function startOptions(range: Range, ranges: Range[]): string[] {
  const others = ranges.filter(r => r.id !== range.id && isValid(r));
  return TIME_OPTIONS.filter(t => {
    if (t === range.start) return true;
    const m = toMinutes(t);
    return !others.some(r => m >= toMinutes(r.start) && m < toMinutes(r.end, true));
  });
}

/** End times after the start that don't run into a later range; 00:00 = midnight. */
export function endOptions(range: Range, ranges: Range[]): string[] {
  const start = toMinutes(range.start);
  const nextStart = Math.min(
    DAY_MINUTES,
    ...ranges
      .filter(r => r.id !== range.id && isValid(r) && toMinutes(r.start) >= start)
      .map(r => toMinutes(r.start)),
  );
  return [...TIME_OPTIONS.slice(1), MIDNIGHT].filter(t => {
    if (t === range.end) return true;
    const m = toMinutes(t, true);
    return m > start && m <= nextStart;
  });
}

/** The app's row message, plus overlaps (which the backend refuses). */
export function rangeError(range: Range, ranges: Range[]): string | null {
  if (!isValid(range)) return 'Start time must be before end time';
  const s = toMinutes(range.start);
  const e = toMinutes(range.end, true);
  const overlaps = ranges.some(
    r => r.id !== range.id && isValid(r) && s < toMinutes(r.end, true) && toMinutes(r.start) < e,
  );
  return overlaps ? 'This time overlaps another one' : null;
}

export function weekHasErrors(week: WeekHours): boolean {
  return DAYS.some(d => week[d].some(r => rangeError(r, week[d])));
}

export const weekHasHours = (week: WeekHours) => DAYS.some(d => week[d].length > 0);

export type SavePlan = {
  /** Days saved before that are empty now (DELETE /working-hours/:day). */
  deleteDays: Day[];
  /** POST body for the days that have hours, or null when none do. */
  body: {
    timezone: string;
    workingHours: { day: Day; ranges: { start: string; end: string }[] }[];
  } | null;
};

/**
 * What Save sends. POST replaces only the days it lists, so a day emptied here is deleted on its own. The app deletes a
 * day the moment its last range is removed; here nothing changes until Save.
 */
export function savePlan(
  week: WeekHours,
  saved: WorkingHoursResponse | undefined,
  timezone: string,
): SavePlan {
  const savedDays = new Set((saved?.schedule ?? []).map(s => s.day.toUpperCase()));
  const deleteDays = DAYS.filter(d => savedDays.has(d) && week[d].length === 0);
  const workingHours = DAYS.filter(d => week[d].length > 0).map(day => ({
    day,
    ranges: [...week[day]]
      .sort((a, b) => toMinutes(a.start) - toMinutes(b.start))
      .map(r => ({
        start: r.start,
        // Midnight as an end is 24:00 to the backend.
        end: r.end === MIDNIGHT && r.start !== MIDNIGHT ? API_END_OF_DAY : r.end,
      })),
  }));
  return { deleteDays, body: workingHours.length ? { timezone, workingHours } : null };
}

/** "+05:45" for a zone right now (Intl's longOffset: "GMT+05:45"; "GMT" alone = +00:00). */
export function zoneOffset(zone: string, at = new Date()): string {
  try {
    const part = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' })
      .formatToParts(at)
      .find(p => p.type === 'timeZoneName')?.value;
    const offset = part?.replace('GMT', '') ?? '';
    return offset || '+00:00';
  } catch {
    return '+00:00';
  }
}

const offsetMinutes = (offset: string) => {
  const sign = offset.startsWith('-') ? -1 : 1;
  const [h, m] = offset.slice(1).split(':').map(Number);
  return sign * (h * 60 + (m || 0));
};

/**
 * Time zones for the picker, "(GMT+05:45) Kathmandu, Asia", ordered by offset. The app lists tzdb country names; the
 * browser only knows zone names, so the city stands in for the country.
 */
export function timezoneOptions(
  zones: string[] = Intl.supportedValuesOf?.('timeZone') ?? [],
  keep: string[] = [],
): { value: string; label: string }[] {
  const all = [...new Set([...zones, ...keep.filter(Boolean)])];
  return all
    .map(zone => {
      const offset = zoneOffset(zone);
      const parts = zone.split('/');
      const city = parts[parts.length - 1].replaceAll('_', ' ');
      const region = parts.length > 1 ? `, ${parts[0]}` : '';
      return {
        value: zone,
        label: `(GMT${offset}) ${city}${region}`,
        minutes: offsetMinutes(offset),
      };
    })
    .sort((a, b) => a.minutes - b.minutes || a.label.localeCompare(b.label))
    .map(({ value, label }) => ({ value, label }));
}
