'use client';

import { AppSelect, type AppSelectOption } from '@/components/shared/app-select';
import { COUNTRIES } from '@/lib/data/countries';
import { cn } from '@/lib/utils';

// One row per code: countries sharing one (+358 Aland Islands, Finland) are listed together, so each stays findable.
const OPTIONS: AppSelectOption[] = (() => {
  const names = new Map<string, string[]>();
  for (const c of COUNTRIES) names.set(c.dialCode, [...(names.get(c.dialCode) ?? []), c.name]);
  return [...names].map(([code, list]) => ({ value: code, label: `${code} ${list.join(', ')}` }));
})();

/**
 * The phone number's country code (boss, 2026-12-18): the box shows only the code ("+977", the long "+977 Nepal" was
 * cut off), and tapping it opens the app's own searchable list (AppSelect, as the timezone picker), not the
 * browser's. `className` styles the box (border, height, width, text).
 */
export function DialCodeSelect({
  value,
  onChange,
  className,
  invalid,
}: {
  value: string;
  onChange: (value: string) => void;
  className?: string;
  invalid?: boolean;
}) {
  return (
    <AppSelect
      ariaLabel="Country code"
      searchable
      value={value}
      options={OPTIONS}
      onChange={onChange}
      invalid={invalid}
      shownLabel={o => o.value}
      listMinWidth="min(300px, 100vw - 32px)"
      chevronClassName="h-4 w-4 text-primary"
      className={cn('shrink-0', className)}
    />
  );
}
