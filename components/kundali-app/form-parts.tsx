'use client';

import { useEffect, useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import clsx from 'clsx';

import { RecurringIcon } from '@/components/account/app-icons';

/**
 * Form pieces of the app's kundali and matchmaking forms (ap/src/screens/Kundali): pill fields with the app's
 * Raleway labels and right-hand icons, the round "don't know my birth time" check, the note, and its time picker.
 */

type IconProps = { className?: string };

/** ap assets/svgIcons/person.svg */
export function PersonIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path
        d="M12 10C14.2091 10 16 8.20914 16 6C16 3.79086 14.2091 2 12 2C9.79086 2 8 3.79086 8 6C8 8.20914 9.79086 10 12 10Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        opacity="0.5"
        d="M20 17.5C20 19.985 20 22 12 22C4 22 4 19.985 4 17.5C4 15.015 7.582 13 12 13C16.418 13 20 15.015 20 17.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}

/** ap assets/svgIcons/ic_location.svg */
export function LocationIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path
        opacity="0.3"
        d="M12 4C9.24 4 7 6.24 7 9C7 11.85 9.92 16.21 12 18.88C14.11 16.19 17 11.88 17 9C17 6.24 14.76 4 12 4Z"
        fill="currentColor"
      />
      <path
        d="M12 2C8.13 2 5 5.13 5 9C5 14.25 12 22 12 22C12 22 19 14.25 19 9C19 5.13 15.87 2 12 2ZM7 9C7 6.24 9.24 4 12 4C14.76 4 17 6.24 17 9C17 11.88 14.12 16.19 12 18.88C9.92 16.21 7 11.85 7 9Z"
        fill="currentColor"
      />
      <circle cx="12" cy="9" r="2.5" fill="currentColor" />
    </svg>
  );
}

/** ap assets/svgIcons/calendar-bold-duotone.svg */
export function CalendarDuoIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path
        d="M6.94 2C7.356 2 7.693 2.324 7.693 2.724V4.184C8.361 4.172 9.11 4.172 9.953 4.172H13.968C14.81 4.172 15.559 4.172 16.227 4.185V2.725C16.227 2.325 16.564 2 16.98 2C17.396 2 17.733 2.324 17.733 2.724V4.25C19.178 4.361 20.127 4.634 20.823 5.305C21.521 5.975 21.805 6.887 21.92 8.277L22 9H2V8.276C2.116 6.886 2.4 5.974 3.097 5.304C3.794 4.634 4.742 4.36 6.187 4.249V2.724C6.187 2.324 6.524 2 6.94 2Z"
        fill="currentColor"
      />
      <path
        opacity="0.5"
        d="M22 14V12C22 11.161 21.996 9.665 21.983 9H2.01C1.997 9.665 2 11.161 2 12V14C2 17.771 2 19.657 3.172 20.828C4.344 21.999 6.228 22 10 22H14C17.77 22 19.656 22 20.828 20.828C22 19.656 22 17.772 22 14Z"
        fill="currentColor"
      />
      {[7, 12, 17].flatMap(x =>
        [13, 17].map(y => <circle key={`${x}-${y}`} cx={x} cy={y} r="1" fill="currentColor" />),
      )}
    </svg>
  );
}

export const appLabelClass =
  'mb-2 block font-raleway text-[16px] font-semibold text-app-primary-800';

/** The app's 56 px pill: maroon border, Nunito semibold text, icon on the right. */
export function appPillClass(opts: { error?: boolean; disabled?: boolean } = {}) {
  return clsx(
    'flex h-14 w-full items-center gap-2 rounded-[32px] border bg-transparent px-5 text-left font-app text-[16px] font-semibold text-[#464646] transition-colors',
    opts.disabled
      ? 'border-app-neutral-400 opacity-60'
      : opts.error
        ? 'border-red-600'
        : 'border-app-primary-800 focus-within:ring-2 focus-within:ring-app-primary-800/15',
  );
}

export function FieldError({ message }: { message?: string }) {
  return message ? (
    <span className="mt-1.5 block px-3 font-app text-[13px] text-red-600">{message}</span>
  ) : null;
}

/** "Don't know my exact birth time": the app's round checkbox. */
export function UnknownTimeCheck({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="mt-3 inline-flex cursor-pointer items-center gap-2 self-start">
      <input
        type="checkbox"
        checked={checked}
        onChange={e => onChange(e.currentTarget.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-app-primary-400 transition-colors peer-checked:border-app-primary-800 peer-checked:bg-app-primary-800 peer-focus-visible:ring-2 peer-focus-visible:ring-app-primary-800/30"
      >
        {checked ? (
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-white" fill="none">
            <path
              d="M3.5 8.5l3 3 6-7"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        ) : null}
      </span>
      <span className="font-app text-[16px] font-medium text-app-primary-800">
        Don&apos;t know my exact birth time
      </span>
    </label>
  );
}

export function BirthTimeNote() {
  return (
    <p className="mt-3 font-app text-[16px] font-medium leading-6 text-[#464646]">
      <span className="text-app-primary-800">Note: </span>
      Without time of birth, we can still achieve up to{' '}
      <span className="text-app-primary-800">80% accurate </span>
      prediction
    </p>
  );
}

export type ClockTime = { hour: string; minute: string; period: 'AM' | 'PM' };

/** "02:05 PM" */
export const formatClockTime = (t: ClockTime) => `${t.hour}:${t.minute} ${t.period}`;

/** The birth time field: shows "hh / mm / am" until set, opens the app's three-column picker. */
export function BirthTimeField({
  id,
  label = 'Enter your birth time',
  value,
  onChange,
  disabled,
  error,
}: {
  id: string;
  label?: string;
  value: ClockTime | null;
  onChange: (t: ClockTime) => void;
  disabled?: boolean;
  error?: string;
}) {
  const [open, setOpen] = useState(false);
  const shown = disabled ? '12:00 PM' : value ? formatClockTime(value) : '';
  return (
    <div>
      <label htmlFor={id} className={appLabelClass}>
        {label}
      </label>
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className={clsx(
          appPillClass({ error: !!error, disabled }),
          'cursor-pointer disabled:cursor-not-allowed',
        )}
      >
        <span className={clsx('min-w-0 flex-1 truncate', !shown && 'font-medium text-[#6b6b6b]')}>
          {shown || 'hh / mm / am'}
        </span>
        <RecurringIcon
          className={clsx(
            'h-6 w-6 shrink-0',
            disabled ? 'text-app-neutral-500' : 'text-app-primary-800',
          )}
        />
      </button>
      <FieldError message={disabled ? undefined : error} />
      <TimePickerDialog
        open={open}
        onOpenChange={setOpen}
        initial={value ?? { hour: '12', minute: '00', period: 'AM' }}
        onConfirm={t => {
          onChange(t);
          setOpen(false);
        }}
      />
    </div>
  );
}

const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
const ITEM = 40;

/** The app's "Select Birth Time" card: Hrs / Min / AM-PM columns, Cancel and Confirm. */
function TimePickerDialog({
  open,
  onOpenChange,
  initial,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: ClockTime;
  onConfirm: (t: ClockTime) => void;
}) {
  const [time, setTime] = useState(initial);
  const hoursRef = useRef<HTMLDivElement>(null);
  const minutesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setTime(initial);
    // Centre the chosen hour and minute once the dialog is drawn.
    const id = window.setTimeout(() => {
      const centre = (el: HTMLDivElement | null, index: number) => {
        if (el) el.scrollTop = Math.max(0, index * ITEM - el.clientHeight / 2 + ITEM / 2);
      };
      centre(hoursRef.current, HOURS.indexOf(initial.hour));
      centre(minutesRef.current, MINUTES.indexOf(initial.minute));
    }, 50);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when it opens
  }, [open]);

  const column = (
    title: string,
    items: readonly string[],
    selected: string,
    pick: (v: string) => void,
    ref?: React.Ref<HTMLDivElement>,
  ) => (
    <div className="flex min-w-0 flex-1 flex-col items-center">
      <span className="mb-2 font-app text-[13px] text-app-primary-800/60">{title}</span>
      <div
        ref={ref}
        className="h-[200px] w-full overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map(v => (
          <button
            key={v}
            type="button"
            onClick={() => pick(v)}
            className={clsx(
              'flex h-10 w-full items-center justify-center rounded-lg font-app text-[16px] text-app-neutral-800',
              v === selected
                ? 'bg-app-primary-200 font-bold'
                : 'font-medium hover:bg-app-primary-800/5',
            )}
          >
            {v}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[80] bg-black/50" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-1/2 z-[81] w-[90vw] max-w-[400px] -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-app-primary-400 bg-[#FFF6E9] p-5 outline-none"
        >
          <DialogPrimitive.Title className="mb-4 text-center font-app text-[20px] font-semibold text-app-primary-800">
            Select Birth Time
          </DialogPrimitive.Title>
          <div className="flex gap-1 px-2">
            {column('Hrs', HOURS, time.hour, hour => setTime(t => ({ ...t, hour })), hoursRef)}
            {column(
              'Min',
              MINUTES,
              time.minute,
              minute => setTime(t => ({ ...t, minute })),
              minutesRef,
            )}
            {column('AM/PM', ['AM', 'PM'], time.period, p =>
              setTime(t => ({ ...t, period: p as 'AM' | 'PM' })),
            )}
          </div>
          <div className="mt-6 flex gap-4">
            <DialogPrimitive.Close className="flex-1 rounded-full border border-app-primary-800 py-3 font-app text-[16px] font-medium text-app-neutral-800">
              Cancel
            </DialogPrimitive.Close>
            <button
              type="button"
              onClick={() => onConfirm(time)}
              className="flex-1 rounded-full bg-app-primary-800 py-3 font-app text-[16px] font-bold text-white"
            >
              Confirm
            </button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
