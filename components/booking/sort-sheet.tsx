'use client';

import { useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import clsx from 'clsx';

import { FilterIcon } from '@/components/astrologers/app-card-icons';
import { SORT_OPTIONS, type SortOption } from '@/lib/booking/consultations';

export type SortFilter<T extends string = SortOption> = {
  sort: T;
  from: string;
  to: string;
  /** Only with `statuses`: '' = any status. */
  status?: string;
  /** Only with `amountRange`: whole rupees as typed, '' = no limit. */
  min?: string;
  max?: string;
};

/**
 * The app's ConsultationSortBottomSheet: sort order and a date range, applied together. Phones: a sheet from the
 * bottom; desktop: a dialog. `active` marks the button when anything differs from the tab's default.
 * `options` swaps the sort list for another single choice (My Payments: the kind of payment). `statuses` and
 * `amountRange` add the app's TransactionFilterBottomSheet sections (My Earnings).
 */
export function SortSheet<T extends string = SortOption>({
  value,
  defaultSort,
  active,
  onApply,
  options = SORT_OPTIONS as unknown as { id: T; label: string }[],
  title = 'Sort & Filter',
  choiceLabel = 'Sort by',
  statuses,
  amountRange = false,
  dateRange = true,
  amountLabel = 'Amount Range',
}: {
  value: SortFilter<T>;
  defaultSort: T;
  active: boolean;
  onApply: (next: SortFilter<T>) => void;
  options?: { id: T; label: string }[];
  title?: string;
  choiceLabel?: string;
  statuses?: { id: string; label: string }[];
  amountRange?: boolean;
  /** Off where dates mean nothing (the remedies shop). */
  dateRange?: boolean;
  amountLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);

  const openChange = (next: boolean) => {
    // Each opening starts from what's applied, like the app.
    if (next) setDraft(value);
    setOpen(next);
  };
  const apply = (next: SortFilter<T>) => {
    onApply(next);
    setOpen(false);
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={openChange}>
      <DialogPrimitive.Trigger
        aria-label={title === 'Sort & Filter' ? 'Sort and filter' : title}
        // Phones: the app's HeaderCircleButton (42px, 1px light maroon ring, its 20px filter icon).
        className="relative flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full border border-app-primary-400 text-app-primary-800 lg:h-11 lg:w-11 lg:border-primary lg:bg-[#F8F3DF]"
      >
        <FilterIcon className="h-5 w-5" />
        {active ? (
          <span
            className="absolute right-2 top-2 h-2 w-2 rounded-full bg-app-primary-800 lg:right-2.5 lg:top-2.5"
            aria-hidden
          />
        ) : null}
      </DialogPrimitive.Trigger>

      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[70] bg-black/20 data-[state=closed]:animate-[drawer-fade-out_300ms_ease-out] data-[state=open]:animate-[drawer-fade-in_300ms_ease-out] motion-reduce:animate-none" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={clsx(
            'fixed z-[71] flex max-h-[85vh] flex-col bg-[#FFFAE6] outline-none',
            // Phones: bottom sheet. Desktop: centred dialog.
            'inset-x-0 bottom-0 rounded-t-[24px] pb-[env(safe-area-inset-bottom)] data-[state=closed]:animate-[sheet-out_300ms_ease-out] data-[state=open]:animate-[sheet-in_300ms_ease-out]',
            'lg:inset-x-auto lg:bottom-auto lg:left-1/2 lg:top-1/2 lg:w-[440px] lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-[24px] lg:pb-0 lg:shadow-xl lg:data-[state=closed]:animate-[drawer-fade-out_200ms_ease-out] lg:data-[state=open]:animate-[drawer-fade-in_200ms_ease-out]',
            'motion-reduce:animate-none',
          )}
        >
          <div className="flex items-center justify-between px-5 pt-5">
            <DialogPrimitive.Title className="font-raleway text-[20px] font-semibold text-primary">
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close aria-label="Close" className="text-primary">
              <X className="h-6 w-6" />
            </DialogPrimitive.Close>
          </div>

          <div className="flex-1 overflow-y-auto px-5 pb-4 pt-4">
            <fieldset className="flex flex-col gap-4">
              <legend className="sr-only">{choiceLabel}</legend>
              {options.map(o => (
                <label key={o.id} className="flex cursor-pointer items-center gap-3">
                  <input
                    type="radio"
                    name={`sheet-${choiceLabel}`}
                    value={o.id}
                    checked={draft.sort === o.id}
                    onChange={() => setDraft(d => ({ ...d, sort: o.id }))}
                    className="h-5 w-5 accent-[#611508]"
                  />
                  <span className="font-app text-[16px] font-medium text-[#1C1C1C]">{o.label}</span>
                </label>
              ))}
            </fieldset>

            {statuses ? (
              <fieldset className="mt-6 flex flex-col gap-4">
                <legend className="mb-3 font-app text-[16px] font-medium text-primary">
                  Status
                </legend>
                {statuses.map(o => (
                  <label key={o.id} className="flex cursor-pointer items-center gap-3">
                    <input
                      type="radio"
                      name={`sheet-${choiceLabel}-status`}
                      value={o.id}
                      checked={(draft.status ?? '') === o.id}
                      onChange={() => setDraft(d => ({ ...d, status: o.id }))}
                      className="h-5 w-5 accent-[#611508]"
                    />
                    <span className="font-app text-[16px] font-medium text-[#1C1C1C]">
                      {o.label}
                    </span>
                  </label>
                ))}
              </fieldset>
            ) : null}

            {dateRange ? (
              <>
                <p className="mb-3 mt-6 font-app text-[16px] font-medium text-primary">
                  Date Range
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <DateField
                    label="From date"
                    value={draft.from}
                    max={draft.to || undefined}
                    onChange={from => setDraft(d => ({ ...d, from }))}
                  />
                  <DateField
                    label="To date"
                    value={draft.to}
                    min={draft.from || undefined}
                    onChange={to => setDraft(d => ({ ...d, to }))}
                  />
                </div>
              </>
            ) : null}

            {amountRange ? (
              <>
                <p className="mb-3 mt-6 font-app text-[16px] font-medium text-primary">
                  {amountLabel}
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <AmountField
                    label="Min amount"
                    value={draft.min ?? ''}
                    onChange={min => setDraft(d => ({ ...d, min }))}
                  />
                  <AmountField
                    label="Max amount"
                    value={draft.max ?? ''}
                    onChange={max => setDraft(d => ({ ...d, max }))}
                  />
                </div>
              </>
            ) : null}
          </div>

          <div className="flex gap-3 border-t border-[#e8ddd0] px-5 py-4">
            <button
              type="button"
              onClick={() =>
                apply({
                  sort: defaultSort,
                  from: '',
                  to: '',
                  ...(statuses && { status: '' }),
                  ...(amountRange && { min: '', max: '' }),
                })
              }
              className="h-12 flex-1 rounded-full border border-primary font-app text-[16px] text-primary"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => apply(draft)}
              className="h-12 flex-1 rounded-full bg-primary font-app text-[16px] text-white"
            >
              Apply
            </button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** Whole rupees only, like the app (it strips anything but digits). */
function AmountField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-app text-[13px] text-[#6d6d6d]">{label}</span>
      <input
        type="text"
        inputMode="numeric"
        value={value}
        placeholder="NPR"
        onChange={e => onChange(e.target.value.replace(/\D/g, ''))}
        className="h-11 w-full rounded-xl border border-[#c9837a] bg-white px-3 font-app text-[16px] text-[#1C1C1C] outline-none focus:border-primary"
      />
    </label>
  );
}

function DateField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: string;
  min?: string;
  max?: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="font-app text-[13px] text-[#6d6d6d]">{label}</span>
      <span className="relative block min-w-0">
        <input
          type="date"
          value={value}
          min={min ?? '2000-01-01'}
          max={max}
          onChange={e => onChange(e.target.value)}
          className="h-11 w-full min-w-0 rounded-xl border border-[#c9837a] bg-[#FCF6E8] px-3 font-app text-[16px] text-[#1C1C1C] outline-none focus:border-primary"
        />
        {/* iPhone Safari shows an empty date field blank; say what goes there. Other browsers show their own dd/mm/yyyy. */}
        {value ? null : (
          <span className="pointer-events-none absolute inset-y-0 left-3 hidden items-center font-app text-[15px] text-[#9a8f86] [@supports(-webkit-touch-callout:none)]:flex">
            Select date
          </span>
        )}
      </span>
    </label>
  );
}
