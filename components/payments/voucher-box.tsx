'use client';

import type { RefObject } from 'react';
import { Loader2 } from 'lucide-react';
import clsx from 'clsx';

import { type VoucherQuote, quoteLabels } from '@/lib/payments/voucher';

/** Type a voucher code and Apply. Enter applies too, and never reaches a form around the checkout. */
export function VoucherBox({
  text,
  checking,
  problem,
  disabled,
  inputRef,
  onType,
  onApply,
}: {
  text: string;
  checking: boolean;
  problem: string | null;
  disabled: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
  onType: (text: string) => void;
  onApply: () => void;
}) {
  return (
    <form
      noValidate
      onSubmit={event => {
        event.preventDefault();
        event.stopPropagation();
        onApply();
      }}
      className="flex shrink-0 flex-col gap-2.5"
    >
      <label
        htmlFor="voucher-code"
        className="text-[16px] font-medium leading-5 text-app-primary-800"
      >
        Voucher code <span className="text-[14px] text-app-neutral-600">(optional)</span>
      </label>
      <div className="flex gap-2">
        <input
          ref={inputRef}
          id="voucher-code"
          type="text"
          value={text}
          onChange={event => onType(event.target.value)}
          disabled={disabled}
          maxLength={40}
          placeholder="Enter code"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? 'voucher-problem' : undefined}
          className={clsx(
            'h-12 min-w-0 flex-1 rounded-[8px] border bg-white px-4 text-[16px] uppercase text-app-dark outline-none placeholder:normal-case placeholder:text-app-neutral-500 focus:border-2 focus:px-[15px] disabled:opacity-60',
            problem
              ? 'border-app-angry-500'
              : 'border-app-primary-400 focus:border-app-primary-800',
          )}
        />
        <button
          type="submit"
          disabled={disabled || checking || !text.trim()}
          aria-label={checking ? 'Checking the voucher' : undefined}
          className="flex h-12 w-[88px] shrink-0 items-center justify-center rounded-[8px] bg-app-primary-800 text-[16px] font-medium text-app-secondary outline-offset-2 disabled:bg-app-primary-400"
        >
          {checking ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : 'Apply'}
        </button>
      </div>
      {problem ? (
        <p id="voucher-problem" role="alert" className="text-[14px] leading-5 text-app-angry-500">
          {problem}
        </p>
      ) : null}
    </form>
  );
}

/** Price, voucher and new total, in place of the one-line price while a voucher is applied. */
export function VoucherBreakdown({
  id,
  title,
  quote,
  disabled,
  removeRef,
  onRemove,
}: {
  id: string;
  title: string;
  quote: VoucherQuote;
  disabled: boolean;
  removeRef: RefObject<HTMLButtonElement | null>;
  onRemove: (byKeyboard: boolean) => void;
}) {
  const amounts = quoteLabels(quote);
  const amount = 'shrink-0 text-[14px] font-medium leading-5 text-app-primary-800';
  return (
    <dl
      id={id}
      className="mt-3 flex flex-col gap-2.5 rounded-[8px] border border-app-neutral-300 bg-white p-3.5"
    >
      <div className="flex items-start justify-between gap-3">
        <dt className="min-w-0 text-[14px] leading-5 text-app-neutral-600">{title}</dt>
        <dd className={amount}>{amounts.price}</dd>
      </div>
      <div className="flex items-start justify-between gap-3">
        <dt className="min-w-0 text-[14px] leading-5 text-app-neutral-600">
          Voucher <span className="break-all font-semibold text-app-primary-800">{quote.code}</span>
          {quote.label ? <span className="block text-[12px] leading-4">{quote.label}</span> : null}
        </dt>
        <dd className="flex shrink-0 flex-col items-end">
          <span className="text-[14px] font-medium leading-5 text-app-primary-800">
            {amounts.discount}
          </span>
          <button
            ref={removeRef}
            type="button"
            disabled={disabled}
            onClick={event => onRemove(event.detail === 0)}
            aria-label={`Remove voucher ${quote.code}`}
            className="-mr-2 -mb-2 rounded-[4px] px-2 py-2 text-[14px] leading-4 text-app-primary-800 underline outline-none focus-visible:ring-1 focus-visible:ring-app-primary-400 disabled:opacity-50"
          >
            Remove
          </button>
        </dd>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-app-neutral-300 pt-2.5">
        <dt className="text-[14px] font-semibold leading-5 text-app-primary-800">Total</dt>
        <dd className="shrink-0 text-[16px] font-bold leading-5 text-app-primary-800">
          {amounts.total}
        </dd>
      </div>
    </dl>
  );
}
