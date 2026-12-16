'use client';

import { useMemo, useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ChevronDown } from 'lucide-react';
import NepaliDate from 'nepali-date-converter';
import clsx from 'clsx';

import { AppSelect } from '@/components/shared/app-select';

/**
 * The app's date of birth picker (ap/src/screens/CalenderEvents/CalendarView + DatePickerSheet): a Nepali (BS) month
 * with each day's English date underneath, Saturdays and Sundays in red, "आज" for today, arrows or a swipe to change
 * month, and the arrow by the month name to jump to any year (BS or AD). The forms keep the date in English (AD) as
 * dd-mm-yyyy, like before; Nepali is only how it is picked.
 */

const BS_MONTHS = [
  'वैशाख',
  'जेठ',
  'असार',
  'साउन',
  'भदौ',
  'असोज',
  'कात्तिक',
  'मंसिर',
  'पुस',
  'माघ',
  'फागुन',
  'चैत',
];
const AD_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const WEEKDAYS = ['आइत', 'सोम', 'मंगल', 'बुध', 'बिहि', 'शुक्र', 'शनि'];
const NP_DIGITS = '०१२३४५६७८९';
const toNp = (n: number | string) => String(n).replace(/[0-9]/g, d => NP_DIGITS[Number(d)]);

/** The converter's range (BS 2001-2089), the same years the app offers. */
const BS_YEARS = Array.from({ length: 89 }, (_, i) => 2001 + i);
const AD_YEARS = Array.from({ length: 90 }, (_, i) => 1944 + i);

const pad = (n: number) => String(n).padStart(2, '0');
const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** dd-mm-yyyy <-> yyyy-mm-dd */
const ddmmToIso = (v: string) => {
  const m = v.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
};
const isoToDdmm = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return `${d}-${m}-${y}`;
};
const isoToDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};

function daysInBsMonth(year: number, month: number) {
  const next = new NepaliDate(
    month === 11 ? year + 1 : year,
    month === 11 ? 0 : month + 1,
    1,
  ).toJsDate();
  return new NepaliDate(new Date(next.getTime() - 86_400_000)).getDate();
}

type Cell = {
  bsDay: number;
  bsMonth: number;
  bsYear: number;
  adDay: number;
  iso: string;
  current: boolean;
  sat: boolean;
};

/** The month as weeks, padded with the days of the months around it (the app's buildGrid). */
function buildGrid(year: number, month: number): Cell[][] {
  const days = daysInBsMonth(year, month);
  const firstWeekday = new NepaliDate(year, month, 1).getDay();
  const prevYear = month === 0 ? year - 1 : year;
  const prevMonth = month === 0 ? 11 : month - 1;
  const prevDays = daysInBsMonth(prevYear, prevMonth);
  const nextYear = month === 11 ? year + 1 : year;
  const nextMonth = month === 11 ? 0 : month + 1;

  const ad =
    firstWeekday > 0
      ? new NepaliDate(prevYear, prevMonth, prevDays - firstWeekday + 1).toJsDate()
      : new NepaliDate(year, month, 1).toJsDate();
  ad.setHours(12, 0, 0, 0);

  const cells: Cell[] = [];
  const add = (bsDay: number, bsMonth: number, bsYear: number, current: boolean) => {
    cells.push({
      bsDay,
      bsMonth,
      bsYear,
      adDay: ad.getDate(),
      iso: isoOf(ad),
      current,
      sat: ad.getDay() === 6,
    });
    ad.setDate(ad.getDate() + 1);
  };
  for (let i = firstWeekday - 1; i >= 0; i--) add(prevDays - i, prevMonth, prevYear, false);
  for (let d = 1; d <= days; d++) add(d, month, year, true);
  for (let d = 1; cells.length % 7 !== 0; d++) add(d, nextMonth, nextYear, false);

  const weeks: Cell[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

function bsView(iso: string) {
  const n = new NepaliDate(iso ? isoToDate(iso) : new Date());
  return { year: n.getYear(), month: n.getMonth() };
}

export function NepaliDatePickerDialog({
  open,
  onOpenChange,
  value,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** dd-mm-yyyy (AD), or '' */
  value: string;
  /** dd-mm-yyyy (AD) */
  onSelect: (value: string) => void;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[75] bg-black/50" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-1/2 z-[76] max-h-[94dvh] w-[94vw] max-w-[420px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[20px] border border-app-primary-400 bg-[#FFF6E9] p-4 outline-none"
        >
          <DialogPrimitive.Title className="sr-only">Select date of birth</DialogPrimitive.Title>
          {/* Fresh state each time it opens, starting on the chosen date's month. */}
          {open ? (
            <Calendar
              value={ddmmToIso(value)}
              onPick={iso => {
                onSelect(isoToDdmm(iso));
                onOpenChange(false);
              }}
            />
          ) : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function Calendar({ value, onPick }: { value: string; onPick: (iso: string) => void }) {
  const today = useMemo(() => isoOf(new Date()), []);
  const [view, setView] = useState(() => bsView(value));
  const [jump, setJump] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const shift = (delta: number) =>
    setView(({ year, month }) => {
      const m = month + delta;
      const y = m > 11 ? year + 1 : m < 0 ? year - 1 : year;
      // Stay inside the years the converter knows.
      if (y < BS_YEARS[0] || y > BS_YEARS[BS_YEARS.length - 1]) return { year, month };
      return { year: y, month: (m + 12) % 12 };
    });

  const grid = useMemo(() => buildGrid(view.year, view.month), [view]);
  const adLabel = useMemo(() => {
    const first = new NepaliDate(view.year, view.month, 1).toJsDate();
    const last = isoToDate(
      grid
        .flat()
        .filter(c => c.current)
        .at(-1)!.iso,
    );
    const s = AD_MONTHS[first.getMonth()];
    const e = AD_MONTHS[last.getMonth()];
    return s === e ? `${s} ${last.getFullYear()}` : `${s}/${e} ${last.getFullYear()}`;
  }, [view, grid]);

  if (jump) {
    return (
      <JumpPanel
        value={value || today}
        onCancel={() => setJump(false)}
        onPick={iso => {
          setView(bsView(iso));
          onPick(iso);
        }}
      />
    );
  }

  return (
    <div>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-mukta text-[19px] font-bold text-[#1C1C1C]">
              {BS_MONTHS[view.month]} {toNp(view.year)}
            </span>
            <button
              type="button"
              onClick={() => setJump(true)}
              aria-label="Choose year and month"
              className="flex h-6 w-6 items-center justify-center rounded-full border-[1.5px] border-app-neutral-300 text-app-neutral-500 hover:bg-white"
            >
              <ChevronDown className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>
          <p className="font-app text-[13px] font-semibold text-app-neutral-500">{adLabel}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setView(bsView(today));
              onPick(today);
            }}
            className="rounded-full bg-app-primary-800 px-3.5 py-1 font-mukta text-[14px] font-bold text-white"
          >
            आज
          </button>
          {(['‹', '›'] as const).map((a, i) => (
            <button
              key={a}
              type="button"
              onClick={() => shift(i === 0 ? -1 : 1)}
              aria-label={i === 0 ? 'Previous month' : 'Next month'}
              className="flex h-7 w-7 items-center justify-center rounded-full border-[1.5px] border-[#C8B89A] font-app text-[18px] font-bold leading-none text-app-primary-800 hover:bg-white"
            >
              {a}
            </button>
          ))}
        </div>
      </div>

      <div
        className="touch-pan-y select-none overflow-hidden rounded-xl border border-[#D9CBBA]"
        onPointerDown={e => {
          if (e.pointerType !== 'mouse') touch.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={e => {
          const t = touch.current;
          touch.current = null;
          if (!t) return;
          const dx = e.clientX - t.x;
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - t.y)) shift(dx < 0 ? 1 : -1);
        }}
      >
        <div className="grid grid-cols-7 bg-app-primary-800/5">
          {WEEKDAYS.map((w, i) => (
            <span
              key={w}
              className={clsx(
                'py-1.5 text-center font-mukta text-[13px] font-semibold',
                i < 6 && 'border-r border-[#D9CBBA]',
                i === 0 || i === 6 ? 'text-[#FF3B3B]' : 'text-app-neutral-500',
              )}
            >
              {w}
            </span>
          ))}
        </div>
        {grid.map((week, wi) => (
          <div key={wi} className="grid grid-cols-7 border-t border-[#D9CBBA]">
            {week.map((c, ci) => {
              const isToday = c.iso === today;
              const selected = c.iso === value;
              const holiday = ci === 0 || c.sat;
              const bsColor = selected
                ? 'text-app-primary-800'
                : isToday
                  ? 'text-white'
                  : !c.current
                    ? 'text-app-neutral-300'
                    : holiday
                      ? 'text-[#FF3B3B]'
                      : 'text-[#1C1C1C]';
              const adColor = selected
                ? 'text-app-primary-800'
                : isToday
                  ? 'text-white'
                  : !c.current
                    ? 'text-[#D5D5D5]'
                    : holiday
                      ? 'text-[#FF8A8A]'
                      : 'text-app-neutral-400';
              return (
                <button
                  key={c.iso}
                  type="button"
                  onClick={() => onPick(c.iso)}
                  aria-label={`${c.iso}`}
                  aria-pressed={selected}
                  className={clsx(
                    'flex min-h-[52px] flex-col items-center justify-center py-1.5 transition-colors',
                    ci > 0 && 'border-l border-[#D9CBBA]',
                    selected
                      ? 'bg-app-primary-800/15'
                      : isToday
                        ? 'bg-[#1A6B3A]'
                        : 'hover:bg-app-primary-800/5',
                  )}
                >
                  <span className={clsx('font-mukta text-[17px] font-bold leading-5', bsColor)}>
                    {toNp(c.bsDay)}
                  </span>
                  <span className={clsx('font-app text-[10px] leading-3', adColor)}>{c.adDay}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** The app's DatePickerSheet: BS or AD, then year, month and day, then Select. */
function JumpPanel({
  value,
  onCancel,
  onPick,
}: {
  value: string;
  onCancel: () => void;
  onPick: (iso: string) => void;
}) {
  const [system, setSystem] = useState<'BS' | 'AD'>('BS');
  const [parts, setParts] = useState(() => {
    const n = new NepaliDate(isoToDate(value));
    return { year: n.getYear(), month: n.getMonth(), day: n.getDate() };
  });

  const maxDay = useMemo(() => {
    try {
      return system === 'BS'
        ? daysInBsMonth(parts.year, parts.month)
        : new Date(parts.year, parts.month + 1, 0).getDate();
    } catch {
      return 30;
    }
  }, [system, parts.year, parts.month]);
  const day = Math.min(parts.day, maxDay);

  const toggle = (next: 'BS' | 'AD') => {
    if (next === system) return;
    try {
      if (next === 'AD') {
        const ad = new NepaliDate(parts.year, parts.month, day).toJsDate();
        setParts({ year: ad.getFullYear(), month: ad.getMonth(), day: ad.getDate() });
      } else {
        const n = new NepaliDate(new Date(parts.year, parts.month, day, 12));
        setParts({ year: n.getYear(), month: n.getMonth(), day: n.getDate() });
      }
    } catch {
      // Outside the converter's range: keep the numbers as they are.
    }
    setSystem(next);
  };

  const select = () => {
    const ad =
      system === 'BS'
        ? new NepaliDate(parts.year, parts.month, day).toJsDate()
        : new Date(parts.year, parts.month, day, 12);
    onPick(isoOf(ad));
  };

  const years = system === 'BS' ? BS_YEARS : AD_YEARS;
  const months = system === 'BS' ? BS_MONTHS : AD_MONTHS;
  const show = (n: number) => (system === 'BS' ? toNp(n) : String(n));
  const box =
    'h-11 w-full rounded-xl border border-app-primary-400 bg-white/70 px-3 font-mukta text-[16px] font-semibold text-[#1C1C1C]';

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <p className="font-app text-[17px] font-bold text-app-primary-800">Choose a date</p>
        <div className="flex rounded-full border border-app-primary-400 p-0.5">
          {(['BS', 'AD'] as const).map(s => (
            <button
              key={s}
              type="button"
              onClick={() => toggle(s)}
              aria-pressed={system === s}
              className={clsx(
                'rounded-full px-4 py-1 font-app text-[14px] font-bold transition-colors',
                system === s ? 'bg-app-primary-800 text-white' : 'text-app-primary-800',
              )}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-[1.1fr_1.3fr_0.9fr] gap-2">
        <AppSelect
          ariaLabel="Year"
          value={String(parts.year)}
          options={years.map(y => ({ value: String(y), label: show(y) }))}
          onChange={v => setParts(p => ({ ...p, year: Number(v) }))}
          className={box}
        />
        <AppSelect
          ariaLabel="Month"
          value={String(parts.month)}
          options={months.map((m, i) => ({ value: String(i), label: m }))}
          onChange={v => setParts(p => ({ ...p, month: Number(v) }))}
          className={box}
        />
        <AppSelect
          ariaLabel="Day"
          value={String(day)}
          options={Array.from({ length: maxDay }, (_, i) => ({
            value: String(i + 1),
            label: show(i + 1),
          }))}
          onChange={v => setParts(p => ({ ...p, day: Number(v) }))}
          className={box}
        />
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 rounded-full border border-app-primary-800 py-3 font-app text-[16px] font-medium text-app-neutral-800"
        >
          Back
        </button>
        <button
          type="button"
          onClick={select}
          className="flex-1 rounded-full bg-app-primary-800 py-3 font-app text-[16px] font-bold text-white"
        >
          Select
        </button>
      </div>
    </div>
  );
}
