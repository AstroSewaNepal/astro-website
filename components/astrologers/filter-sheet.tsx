'use client';

import { useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Check, SlidersHorizontal, X } from 'lucide-react';
import clsx from 'clsx';

import {
  activeFilterCount,
  DEFAULT_FILTERS,
  type ListFilters,
  SORT_OPTIONS,
  type SortId,
} from '@/lib/astrologers/list';

type Option = { value: string; label: string };
type Tab = 'sort' | 'language' | 'gender';
type Draft = Pick<ListFilters, 'sort' | 'languages' | 'gender'>;

const TABS: { id: Tab; label: string }[] = [
  { id: 'sort', label: 'Sort by' },
  { id: 'language', label: 'Language' },
  { id: 'gender', label: 'Gender' },
];

/**
 * Filter button + "Sort & Filter" sheet (Figma Astro-Connect/Sort-by; the app's FilterBottomSheet): choices are drafts
 * until Apply. A bottom sheet on phones, a dialog on desktop.
 */
export function FilterSheet({
  filters,
  languages,
  genders,
  onApply,
  variant = 'pill',
}: {
  filters: ListFilters;
  languages: Option[];
  genders: Option[];
  onApply: (next: Draft) => void;
  /** pill = "Filter" button beside the search box; icon = the app's funnel box before the chips (phones). */
  variant?: 'pill' | 'icon';
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('sort');
  const [draft, setDraft] = useState<Draft>(filters);
  const count = activeFilterCount(filters);

  const openSheet = (next: boolean) => {
    if (next)
      setDraft({ sort: filters.sort, languages: filters.languages, gender: filters.gender });
    setOpen(next);
  };
  const apply = (next: Draft) => {
    onApply(next);
    setOpen(false);
  };
  const toggleLanguage = (name: string) =>
    setDraft(d => ({
      ...d,
      languages: d.languages.includes(name)
        ? d.languages.filter(l => l !== name)
        : [...d.languages, name],
    }));

  return (
    <DialogPrimitive.Root open={open} onOpenChange={openSheet}>
      {variant === 'icon' ? (
        <DialogPrimitive.Trigger
          aria-label={count ? `Sort and filter, ${count} on` : 'Sort and filter'}
          className="relative flex h-[34px] w-10 shrink-0 items-center justify-center rounded-[13px] border border-app-primary-800 text-app-primary-800"
        >
          {/* The app's filter.svg */}
          <svg width="22" height="22" viewBox="0 0 16 16" fill="none" aria-hidden>
            <path
              d="M5.99997 8.17826V14.5003C5.99997 14.5855 6.02178 14.6694 6.06332 14.7438C6.10486 14.8183 6.16475 14.8809 6.2373 14.9257C6.30985 14.9705 6.39265 14.996 6.47783 14.9998C6.56301 15.0035 6.64774 14.9855 6.72397 14.9473L9.72397 13.4473C9.80691 13.4057 9.87666 13.3419 9.9254 13.2629C9.97415 13.184 9.99996 13.093 9.99997 13.0003V8.17826L14.387 2.81726C14.4286 2.76644 14.4598 2.70791 14.4788 2.64503C14.4978 2.58215 14.5043 2.51613 14.4978 2.45076C14.4913 2.38539 14.472 2.32194 14.4409 2.26403C14.4099 2.20612 14.3678 2.15489 14.317 2.11326C14.2661 2.07163 14.2076 2.04042 14.1447 2.02141C14.0819 2.00239 14.0158 1.99595 13.9505 2.00245C13.8851 2.00895 13.8216 2.02827 13.7637 2.05929C13.7058 2.09031 13.6546 2.13244 13.613 2.18326L9.11297 7.68326C9.0398 7.77269 8.99987 7.88471 8.99997 8.00026V12.6913L6.99997 13.6913V8.00026C7.00006 7.88471 6.96013 7.77269 6.88697 7.68326L3.05497 3.00026H11C11.1326 3.00026 11.2598 2.94758 11.3535 2.85381C11.4473 2.76004 11.5 2.63287 11.5 2.50026C11.5 2.36765 11.4473 2.24047 11.3535 2.1467C11.2598 2.05294 11.1326 2.00026 11 2.00026H1.99997C1.90525 2.00019 1.81246 2.02704 1.7324 2.07766C1.65234 2.12829 1.58831 2.20061 1.54777 2.28621C1.50722 2.37182 1.49182 2.46718 1.50336 2.56119C1.5149 2.65521 1.55291 2.74401 1.61297 2.81726L5.99997 8.17826Z"
              fill="currentColor"
            />
          </svg>
          {count ? (
            <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] text-white">
              {count}
            </span>
          ) : null}
        </DialogPrimitive.Trigger>
      ) : (
        <DialogPrimitive.Trigger className="flex h-[48px] shrink-0 items-center gap-2 rounded-full border border-[#c9837a] px-5 font-app text-[16px] text-primary">
          <SlidersHorizontal className="h-5 w-5" aria-hidden />
          Filter
          {count ? (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs text-white">
              {count}
            </span>
          ) : null}
        </DialogPrimitive.Trigger>
      )}

      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[80] bg-black/45" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-[81] flex max-h-[85vh] flex-col rounded-t-[24px] bg-[#f8f0dc] px-4 pt-5 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl outline-none sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[480px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[24px] sm:pb-5"
        >
          <div className="flex items-center justify-between">
            <DialogPrimitive.Title className="font-app text-[18px] font-semibold text-[#720A0B]">
              Sort &amp; Filter
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Close"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-[#720A0B] text-white"
            >
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>

          <div className="mt-4 flex gap-2 overflow-x-auto pb-1" role="tablist">
            {TABS.map(t => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={clsx(
                  'shrink-0 rounded-full border px-4 py-1.5 font-app text-[15px]',
                  tab === t.id
                    ? 'border-[#720A0B] bg-[#720A0B] text-white'
                    : 'border-[#BE7B71] text-[#720A0B]',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="mt-3 min-h-[220px] flex-1 overflow-y-auto" role="tabpanel">
            {tab === 'sort'
              ? SORT_OPTIONS.map(o => (
                  <Choice
                    key={o.id}
                    type="radio"
                    label={o.label}
                    checked={draft.sort === o.id}
                    onChange={() => setDraft(d => ({ ...d, sort: o.id as SortId }))}
                  />
                ))
              : null}
            {tab === 'language'
              ? languages.map(o => (
                  <Choice
                    key={o.value}
                    type="checkbox"
                    label={o.label}
                    checked={draft.languages.includes(o.value)}
                    onChange={() => toggleLanguage(o.value)}
                  />
                ))
              : null}
            {tab === 'gender'
              ? genders.map(o => (
                  <Choice
                    key={o.value}
                    type="radio"
                    label={o.label}
                    checked={draft.gender === o.value}
                    // The app lets a second tap clear the gender.
                    onChange={() =>
                      setDraft(d => ({ ...d, gender: d.gender === o.value ? '' : o.value }))
                    }
                  />
                ))
              : null}
          </div>

          <div className="mt-4 flex gap-3">
            {/* Cancel only closes: Reset moved beside the Filter button (boss, 2026-12-17). */}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="h-[48px] flex-1 rounded-full border border-[#720A0B] font-app text-[17px] text-[#720A0B]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => apply(draft)}
              className="h-[48px] flex-1 rounded-full bg-[#720A0B] font-app text-[17px] text-white"
            >
              Apply
            </button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function Choice({
  type,
  label,
  checked,
  onChange,
}: {
  type: 'radio' | 'checkbox';
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      role={type}
      aria-checked={checked}
      onClick={onChange}
      className="flex w-full items-center gap-4 py-2.5 text-left font-app text-[17px] text-[#720A0B]"
    >
      <span
        aria-hidden
        className={clsx(
          'flex h-5 w-5 shrink-0 items-center justify-center border',
          type === 'radio' ? 'rounded-full' : 'rounded-[5px]',
          checked ? 'border-[#720A0B]' : 'border-[#BE7B71]',
          checked && type === 'checkbox' && 'bg-[#720A0B] text-white',
        )}
      >
        {checked && type === 'radio' ? (
          <span className="h-2.5 w-2.5 rounded-full bg-[#720A0B]" />
        ) : null}
        {checked && type === 'checkbox' ? <Check className="h-3.5 w-3.5" /> : null}
      </span>
      {label}
    </button>
  );
}

/**
 * Reset beside the Filter button: back to the default sort with no language or gender (boss, 2026-12-17). The pill
 * sits greyed out while nothing is applied; the compact one (phones, beside the funnel) only shows while something is.
 */
export function ResetFiltersButton({
  filters,
  onReset,
  variant = 'pill',
}: {
  filters: ListFilters;
  onReset: (next: Draft) => void;
  variant?: 'pill' | 'compact';
}) {
  const active = activeFilterCount(filters) > 0;
  const reset = () =>
    onReset({
      sort: DEFAULT_FILTERS.sort,
      languages: DEFAULT_FILTERS.languages,
      gender: DEFAULT_FILTERS.gender,
    });
  if (variant === 'compact') {
    return active ? (
      <button
        type="button"
        onClick={reset}
        className="h-[34px] shrink-0 rounded-[13px] border border-app-primary-800 px-3 font-app text-[14px] text-app-primary-800"
      >
        Reset
      </button>
    ) : null;
  }
  return (
    <button
      type="button"
      onClick={reset}
      disabled={!active}
      className="flex h-[48px] shrink-0 items-center rounded-full border border-[#c9837a] px-5 font-app text-[16px] text-primary transition-opacity disabled:cursor-default disabled:opacity-40"
    >
      Reset
    </button>
  );
}
