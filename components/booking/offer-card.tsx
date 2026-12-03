'use client';

import { Check, ChevronDown, X } from 'lucide-react';
import clsx from 'clsx';

import {
  priceLabel,
  priceParts,
  type ConsultationPackage,
  type Price,
} from '@/lib/booking/packages';

// Inverted (maroon) colours of the selected card on desktop, as the Figma Subscription frame.
const onSelected = 'lg:group-data-[selected=true]:text-white';

/** The app's ConsultationPackageCard / SubscriptionPlanCard (they're the same card with different lines). */
export function OfferCard({
  title,
  lines,
  item,
  selected,
  onSelect,
  action,
  actionOnPhone = false,
  invertSelected = true,
}: {
  title: string;
  lines: string[];
  item: Pick<ConsultationPackage, 'cost' | 'discountedPrice' | 'included' | 'excluded'>;
  selected: boolean;
  onSelect: () => void;
  action: React.ReactNode;
  /** Show the action on phones too, under the opened card (the astrologer's Edit / Delete, as the app). */
  actionOnPhone?: boolean;
  /** Desktop turns the chosen card maroon (the client choosing one); the astrologer's own list keeps them plain. */
  invertSelected?: boolean;
}) {
  const { pay, full, struck, free } = priceParts(item);
  const included = item.included ?? [];
  const excluded = item.excluded ?? [];

  return (
    <div
      data-selected={invertSelected && selected}
      className="group flex h-full flex-col rounded-2xl bg-app-secondary p-4 lg:border lg:border-app-primary-400 lg:data-[selected=true]:border-primary lg:data-[selected=true]:bg-app-primary-800"
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className="flex w-full items-center gap-4 text-left"
      >
        <span className="flex w-1/2 items-center gap-3 border-r border-dashed border-app-primary-400 pr-2.5">
          <Radio selected={selected} />
          <span className="flex min-w-0 flex-col gap-1">
            <span
              className={clsx(
                'font-raleway text-[22px] font-semibold leading-[28px] text-primary lg:text-[24px]',
                onSelected,
              )}
            >
              {title}
            </span>
            {lines.map((line, i) => (
              <span
                key={line}
                className={clsx(
                  'font-app text-app-dark',
                  i === 0 ? 'text-[16px] leading-[22px]' : 'text-[13px] leading-4',
                  'lg:group-data-[selected=true]:text-white/80',
                )}
              >
                {line}
              </span>
            ))}
          </span>
        </span>
        <span className="flex w-1/2 items-center justify-end gap-1.5 pr-1">
          <span className="flex flex-col items-end gap-1">
            {struck && full ? (
              <span
                className={clsx(
                  'font-app text-[14px] leading-[18px] text-app-dark line-through',
                  'lg:group-data-[selected=true]:text-white/70',
                )}
              >
                {priceLabel(full)}
              </span>
            ) : null}
            <span
              className={clsx(
                'font-app text-[18px] font-bold leading-[22px] text-primary lg:text-[22px]',
                onSelected,
              )}
            >
              {free ? 'Free' : pay ? priceLabel(pay as Price) : '-'}
            </span>
          </span>
          <ChevronDown
            className={clsx(
              'h-6 w-6 shrink-0 text-primary transition-transform lg:hidden',
              selected && 'rotate-180',
            )}
            aria-hidden
          />
        </span>
      </button>

      {/* Phones open only the chosen card (the app); desktop shows every card's details (Figma). */}
      <div className={clsx('flex flex-1 flex-col', !selected && 'hidden lg:flex')}>
        {included.length ? (
          <Features title="What's included" items={included} icon="check" />
        ) : null}
        {excluded.length ? (
          <Features title="What's not included" items={excluded} icon="cross" />
        ) : null}
        <div className={clsx('mt-auto pt-6', !actionOnPhone && 'hidden lg:block')}>{action}</div>
      </div>
    </div>
  );
}

function Features({
  title,
  items,
  icon,
}: {
  title: string;
  items: string[];
  icon: 'check' | 'cross';
}) {
  const Icon = icon === 'check' ? Check : X;
  return (
    <div className="mt-4 border-t border-dashed border-app-primary-400 pt-4 lg:group-data-[selected=true]:border-white/40">
      <p className={clsx('mb-2 font-app text-[16px] font-semibold text-primary', onSelected)}>
        {title}
      </p>
      <ul className="flex flex-col gap-2">
        {items.map((text, i) => (
          <li key={`${i}-${text}`} className="flex items-center gap-2.5">
            <span
              className={clsx(
                'flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-full bg-primary text-white',
                'lg:group-data-[selected=true]:bg-white lg:group-data-[selected=true]:text-primary',
              )}
            >
              <Icon className="h-2.5 w-2.5" strokeWidth={3} aria-hidden />
            </span>
            <span className={clsx('font-app text-[14px] font-semibold text-primary', onSelected)}>
              {text}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Radio({ selected }: { selected: boolean }) {
  return (
    <span
      aria-hidden
      className={clsx(
        'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-primary',
        'lg:group-data-[selected=true]:border-white',
      )}
    >
      {selected ? (
        <span className="h-2.5 w-2.5 rounded-full bg-primary lg:group-data-[selected=true]:bg-white" />
      ) : null}
    </span>
  );
}
