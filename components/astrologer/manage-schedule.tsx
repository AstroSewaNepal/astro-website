'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, Loader2, Minus, Plus } from 'lucide-react';
import clsx from 'clsx';

import { useBackendClient } from '@/hooks/use-backend-client';
import { BackendError } from '@/lib/backend/client';
import {
  addRange,
  DAYS,
  dayLabel,
  endOptions,
  initialTimezone,
  ownWorkingHoursKey,
  rangeError,
  savePlan,
  startOptions,
  timeLabel,
  timezoneOptions,
  weekFromApi,
  weekHasErrors,
  weekHasHours,
  workingDayPath,
  workingHoursPath,
  type Day,
  type Range,
  type WeekHours,
  type WorkingHoursResponse,
} from '@/lib/astrologer/schedule';

type Notice = { tone: 'ok' | 'error'; text: string };

const deviceZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return '';
  }
};

/**
 * The app's Manage Schedule: a time zone and, for each day of the week, one or more working ranges in half-hour steps
 * (a day with none is Unavailable). Unlike the app, nothing is saved until Save (the app deletes a day as soon as its
 * last range is removed). Phones copy the app; desktop is Figma's Set working hours list.
 */
export function ManageSchedule() {
  const backend = useBackendClient();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const userId = session?.user?.id ?? '';
  // Edits; null = showing the saved schedule (again after each save).
  const [draft, setDraft] = useState<{ week: WeekHours; timezone: string } | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  // "Can't add more" shows under the day that was tapped (the app's toast).
  const [dayNote, setDayNote] = useState<{ day: Day; text: string } | null>(null);

  const saved = useQuery({
    queryKey: ownWorkingHoursKey(userId),
    queryFn: () => backend.get<WorkingHoursResponse>(workingHoursPath(userId)),
    enabled: !!userId,
  });

  const base = useMemo(
    () =>
      saved.data
        ? {
            week: weekFromApi(saved.data),
            timezone: initialTimezone(saved.data.timezone, deviceZone()),
          }
        : null,
    [saved.data],
  );
  const form = draft ?? base;
  const week = form?.week ?? null;
  const timezone = form?.timezone ?? '';
  const edit = (patch: Partial<{ week: WeekHours; timezone: string }>) =>
    setDraft(prev => {
      const current = prev ?? base;
      return current ? { ...current, ...patch } : prev;
    });

  useEffect(() => {
    if (notice?.tone !== 'ok') return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const zones = useMemo(() => timezoneOptions(undefined, [timezone]), [timezone]);
  const hadHours = (saved.data?.schedule?.length ?? 0) > 0;

  const save = useMutation({
    mutationFn: async () => {
      if (!week) return;
      const plan = savePlan(week, saved.data, timezone);
      for (const day of plan.deleteDays) await backend.delete(workingDayPath(userId, day));
      if (plan.body) await backend.post(workingHoursPath(userId), plan.body);
    },
    onSuccess: async () => {
      // Home's Schedule switch reads the same query.
      await queryClient.invalidateQueries({ queryKey: ownWorkingHoursKey(userId) });
      setDraft(null);
      setNotice({
        tone: 'ok',
        text: `Working hours ${hadHours ? 'updated' : 'created'} successfully`,
      });
    },
    onError: async error => {
      // A day may have been deleted before the failure: show what the server holds now.
      await queryClient.invalidateQueries({ queryKey: ownWorkingHoursKey(userId) });
      setNotice({
        tone: 'error',
        text:
          error instanceof BackendError
            ? error.message
            : 'Could not save working hours. Please try again.',
      });
    },
  });

  const setDay = (day: Day, ranges: Range[]) => {
    setDayNote(null);
    if (week) edit({ week: { ...week, [day]: ranges } });
  };

  const add = (day: Day) => {
    if (!week) return;
    const result = addRange(week[day]);
    if ('error' in result) setDayNote({ day, text: result.error });
    else setDay(day, result.ranges);
  };

  const changed = week ? savePlan(week, saved.data, timezone) : null;
  const canSave =
    !!week &&
    !save.isPending &&
    !!timezone &&
    !weekHasErrors(week) &&
    (weekHasHours(week) || (changed?.deleteDays.length ?? 0) > 0);

  return (
    <div className="flex w-full flex-col lg:max-w-[760px]">
      <h1 className="mb-5 font-raleway text-[24px] font-semibold text-primary lg:font-app lg:text-[30px] lg:font-bold lg:text-app-primary-900">
        Manage Schedule
      </h1>

      {notice ? (
        <p
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={clsx(
            'mb-4 flex items-start gap-2 rounded-xl px-3 py-2 font-app text-[15px]',
            notice.tone === 'ok'
              ? 'bg-app-green/10 text-app-neutral-800'
              : 'bg-app-primary-50 text-app-primary-900',
          )}
        >
          <span className="flex-1">{notice.text}</span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setNotice(null)}
            className="px-1"
          >
            ×
          </button>
        </p>
      ) : null}

      {!userId || saved.isPending ? (
        <div className="flex justify-center py-20" role="status" aria-label="Loading">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : saved.isError || !week ? (
        <div className="py-16 text-center font-app text-[17px] text-app-primary-900">
          <p>We could not load your working hours.</p>
          <button
            type="button"
            onClick={() => saved.refetch()}
            className="mt-2 text-primary underline"
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-4">
            <label
              htmlFor="schedule-timezone"
              className="shrink-0 font-raleway text-[18px] font-semibold text-primary"
            >
              Timezone
            </label>
            <div className="relative min-w-0 flex-1">
              <select
                id="schedule-timezone"
                value={timezone}
                onChange={e => edit({ timezone: e.target.value })}
                className="h-10 w-full appearance-none truncate rounded-full border border-app-primary-400 bg-app-secondary pl-4 pr-9 font-app text-[15px] text-primary outline-none focus:border-primary"
              >
                {zones.map(z => (
                  <option key={z.value} value={z.value}>
                    {z.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-primary"
                aria-hidden
              />
            </div>
          </div>

          <ul className="mt-4">
            {DAYS.map(day => (
              <DayRow
                key={day}
                day={day}
                ranges={week[day]}
                disabled={save.isPending}
                note={dayNote?.day === day ? dayNote.text : null}
                onAdd={() => add(day)}
                onChange={ranges => setDay(day, ranges)}
              />
            ))}
          </ul>

          <button
            type="button"
            disabled={!canSave}
            onClick={() => {
              setNotice(null);
              save.mutate();
            }}
            className="mt-6 flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-primary font-app text-[17px] text-white disabled:opacity-50"
          >
            {save.isPending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
            {hadHours ? 'Update' : 'Save'}
          </button>
        </>
      )}
    </div>
  );
}

const roundButton =
  'flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-white disabled:opacity-50';

/** The app's SetTimeForDay: Unavailable + add, or the ranges with remove, and add on the first one. */
function DayRow({
  day,
  ranges,
  disabled,
  note,
  onAdd,
  onChange,
}: {
  day: Day;
  ranges: Range[];
  disabled: boolean;
  note: string | null;
  onAdd: () => void;
  onChange: (ranges: Range[]) => void;
}) {
  const label = dayLabel(day);
  const update = (id: string, patch: Partial<Range>) =>
    onChange(ranges.map(r => (r.id === id ? { ...r, ...patch } : r)));
  const addButton = (
    <button
      type="button"
      aria-label={`Add hours on ${label}`}
      onClick={onAdd}
      disabled={disabled}
      className={roundButton}
    >
      <Plus className="h-4 w-4" strokeWidth={3} aria-hidden />
    </button>
  );

  return (
    <li className="border-b border-dashed border-app-primary-400 py-4 last:border-b-0">
      <div className="flex items-start gap-2">
        <span className="w-10 shrink-0 pt-2 font-app text-[16px] font-semibold text-primary lg:w-14">
          {label}
        </span>
        {ranges.length === 0 ? (
          <div className="flex min-h-10 flex-1 items-center justify-between gap-2">
            <span className="rounded-full border border-app-primary-400 px-3 py-1 font-app text-[13px] text-app-angry-500">
              Unavailable
            </span>
            {addButton}
          </div>
        ) : (
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            {ranges.map((range, i) => {
              const error = rangeError(range, ranges);
              return (
                <div key={range.id}>
                  <div className="flex items-center gap-1.5 lg:gap-3">
                    <TimeSelect
                      label={`${label} start`}
                      value={range.start}
                      options={startOptions(range, ranges)}
                      invalid={!!error}
                      onChange={start => update(range.id, { start })}
                    />
                    <span className="font-app text-[13px] text-app-neutral-600">to</span>
                    <TimeSelect
                      label={`${label} end`}
                      value={range.end}
                      options={endOptions(range, ranges)}
                      invalid={!!error}
                      onChange={end => update(range.id, { end })}
                    />
                    <div className="ml-auto flex w-[64px] shrink-0 justify-end gap-2">
                      <button
                        type="button"
                        aria-label={`Remove ${timeLabel(range.start)} to ${timeLabel(range.end)} on ${label}`}
                        onClick={() => onChange(ranges.filter(r => r.id !== range.id))}
                        disabled={disabled}
                        className={roundButton}
                      >
                        <Minus className="h-4 w-4" strokeWidth={3} aria-hidden />
                      </button>
                      {i === 0 ? addButton : <span className="w-7" aria-hidden />}
                    </div>
                  </div>
                  {error ? (
                    <p className="mt-1 font-app text-[13px] text-app-angry-500">{error}</p>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
      {note ? (
        <p role="alert" className="mt-2 pl-12 font-app text-[13px] text-app-angry-500 lg:pl-16">
          {note}
        </p>
      ) : null}
    </li>
  );
}

function TimeSelect({
  label,
  value,
  options,
  invalid,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  invalid: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative min-w-0 flex-1 lg:max-w-[150px]">
      <select
        aria-label={label}
        aria-invalid={invalid}
        value={value}
        onChange={e => onChange(e.target.value)}
        className="h-10 w-full min-w-0 appearance-none rounded-full border border-app-primary-400 bg-transparent pl-3 pr-6 font-app text-[14px] font-semibold text-app-primary-900 outline-none focus:border-primary aria-[invalid=true]:border-app-angry-500 lg:pl-4 lg:text-[15px]"
      >
        {options.map(t => (
          <option key={t} value={t}>
            {timeLabel(t)}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-primary"
        aria-hidden
      />
    </div>
  );
}
