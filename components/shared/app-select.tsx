'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import { ChevronDown, Search } from 'lucide-react';
import clsx from 'clsx';

import { CheckCircleIcon } from '@/components/account/app-icons';

export type AppSelectOption = { value: string; label: string };

/**
 * The app's dropdown (PackageDropdown) for the web: a browser <select> list can't be styled, so this draws its own.
 * Cream list with the rose border, bordered rows, the chosen row tinted with the check circle, opened scrolled to the
 * chosen row; `searchable` adds the app's search box (timezones). Keys: arrows, Home/End, Enter, Esc.
 */
export function AppSelect({
  value,
  options,
  onChange,
  ariaLabel,
  id,
  searchable = false,
  placeholder = 'Select',
  invalid = false,
  disabled = false,
  className,
  chevronClassName = 'h-4 w-4',
  shownLabel,
  listMinWidth,
}: {
  value: string;
  options: AppSelectOption[];
  onChange: (value: string) => void;
  ariaLabel?: string;
  id?: string;
  searchable?: boolean;
  placeholder?: string;
  invalid?: boolean;
  disabled?: boolean;
  /** The closed box: size, border, padding, text. */
  className?: string;
  chevronClassName?: string;
  /** What the closed box shows for the chosen option, when shorter than its list label (a phone code: "+977"). */
  shownLabel?: (option: AppSelectOption) => string;
  /** The list can be wider than a narrow box (country names under a phone code), e.g. "min(300px, 100vw - 32px)". */
  listMinWidth?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const baseId = useId();
  const optionId = (index: number) => `${baseId}-option-${index}`;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter(o => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);
  const selected = options.find(o => o.value === value);

  // Opening: start on the chosen row, scrolled to the middle of the list like the app.
  useEffect(() => {
    if (!open) return;
    const index = shown.findIndex(o => o.value === value);
    setActive(index);
    const frame = requestAnimationFrame(() => {
      (searchable ? searchRef.current : listRef.current)?.focus();
      scrollToRow(index, 'center');
    });
    return () => cancelAnimationFrame(frame);
    // Only on open: typing in the search keeps its own place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const scrollToRow = (index: number, where: 'center' | 'nearest') => {
    const list = listRef.current;
    const row = index >= 0 ? document.getElementById(optionId(index)) : null;
    if (!list || !row) return;
    if (where === 'center') {
      list.scrollTop = row.offsetTop - list.clientHeight / 2 + row.offsetHeight / 2;
    } else if (row.offsetTop < list.scrollTop) {
      list.scrollTop = row.offsetTop;
    } else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight;
    }
  };

  const choose = (option: AppSelectOption) => {
    setOpen(false);
    if (option.value !== value) onChange(option.value);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const last = shown.length - 1;
    const move = (index: number) => {
      event.preventDefault();
      const next = Math.max(0, Math.min(last, index));
      setActive(next);
      scrollToRow(next, 'nearest');
    };
    if (event.key === 'ArrowDown') move(active + 1);
    else if (event.key === 'ArrowUp') move(active < 0 ? last : active - 1);
    else if (event.key === 'Home' && !searchable) move(0);
    else if (event.key === 'End' && !searchable) move(last);
    else if (event.key === 'Enter' || (event.key === ' ' && !searchable)) {
      event.preventDefault();
      if (shown[active]) choose(shown[active]);
    }
  };

  return (
    <PopoverPrimitive.Root
      open={open}
      onOpenChange={next => {
        setOpen(next);
        if (!next) setQuery('');
      }}
    >
      <PopoverPrimitive.Trigger asChild disabled={disabled}>
        <button
          type="button"
          id={id}
          aria-label={ariaLabel}
          aria-haspopup="listbox"
          data-invalid={invalid || undefined}
          className={clsx(
            'flex min-w-0 items-center justify-between gap-1 text-left outline-none disabled:opacity-60',
            className,
          )}
        >
          <span className={clsx('min-w-0 truncate', !selected && 'text-app-neutral-600')}>
            {selected ? (shownLabel ? shownLabel(selected) : selected.label) : placeholder}
          </span>
          <ChevronDown
            aria-hidden
            className={clsx(
              'shrink-0 text-primary transition-transform duration-300',
              open && 'rotate-180',
              chevronClassName,
            )}
          />
        </button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={6}
          collisionPadding={8}
          onOpenAutoFocus={event => event.preventDefault()}
          style={listMinWidth ? { minWidth: `calc(${listMinWidth})` } : undefined}
          className="z-[80] flex max-h-[min(320px,var(--radix-popover-content-available-height))] w-[max(var(--radix-popover-trigger-width),8.5rem)] max-w-[calc(100vw-16px)] flex-col rounded-lg border-[1.5px] border-app-primary-400 bg-app-secondary p-1.5 shadow-[0_8px_24px_-12px_rgba(114,10,11,0.35)] outline-none data-[state=open]:animate-[drawer-fade-in_150ms_ease-out] motion-reduce:animate-none"
        >
          {searchable ? (
            <label className="mb-2 flex shrink-0 items-center gap-2 rounded-lg border-[1.5px] border-app-primary-400 px-3 py-2">
              <Search className="h-4 w-4 shrink-0 text-app-neutral-600" aria-hidden />
              <input
                ref={searchRef}
                value={query}
                onChange={event => {
                  setQuery(event.target.value);
                  setActive(0);
                  if (listRef.current) listRef.current.scrollTop = 0;
                }}
                onKeyDown={onKeyDown}
                placeholder="Search..."
                aria-label={`Search ${ariaLabel ?? 'options'}`}
                aria-controls={`${baseId}-list`}
                aria-activedescendant={active >= 0 ? optionId(active) : undefined}
                className="min-w-0 flex-1 bg-transparent font-app text-[15px] text-[#464646] outline-none placeholder:text-app-neutral-600"
              />
            </label>
          ) : null}
          <div
            ref={listRef}
            id={`${baseId}-list`}
            role="listbox"
            aria-label={ariaLabel}
            tabIndex={searchable ? undefined : -1}
            onKeyDown={searchable ? undefined : onKeyDown}
            aria-activedescendant={!searchable && active >= 0 ? optionId(active) : undefined}
            className="relative flex max-h-[250px] min-h-0 flex-col gap-0.5 overflow-y-auto overscroll-contain outline-none [scrollbar-width:thin]"
          >
            {shown.length === 0 ? (
              <p className="py-6 text-center font-app text-[14px] text-app-neutral-600">
                No Options Available
              </p>
            ) : (
              shown.map((option, index) => {
                const isSelected = option.value === value;
                return (
                  <div
                    key={option.value}
                    id={optionId(index)}
                    role="option"
                    aria-selected={isSelected}
                    onPointerMove={() => active !== index && setActive(index)}
                    onClick={() => choose(option)}
                    className={clsx(
                      'flex min-h-10 shrink-0 cursor-pointer items-center gap-2 rounded-lg border-[0.5px] border-app-primary-400 px-3 py-2 font-app text-[15px] font-medium',
                      isSelected ? 'bg-primary/[0.09] text-primary' : 'text-[#464646]',
                      index === active && !isSelected && 'bg-app-primary-50',
                      index === active && 'ring-1 ring-inset ring-primary/40',
                    )}
                  >
                    <span className="min-w-0 flex-1">{option.label}</span>
                    {isSelected ? (
                      <CheckCircleIcon className="h-4 w-4 shrink-0 text-primary" />
                    ) : (
                      <span className="w-4 shrink-0" aria-hidden />
                    )}
                  </div>
                );
              })
            )}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
