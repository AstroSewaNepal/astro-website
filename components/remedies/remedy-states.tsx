import { RotateCw } from 'lucide-react';
import clsx from 'clsx';

// The design's full-page states (boss's Figma "Error State" and "Loading State", 2026-12-18): a line drawing, a
// title, one or two lines under it, and "Try Again" or three dots. Made for Remedies; since 2026-12-21 every web
// app screen's first load and load failure use them (boss). The drawings are small files (one flat colour, 2x the
// shown size: 19 KB and 6 KB) and the browser keeps them after the first screen.

function Frame({
  art,
  title,
  text,
  children,
  className,
}: {
  art: 'error' | 'loading';
  title: string;
  text: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx('flex flex-col items-center gap-5 px-2 py-10 text-center', className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- design artwork */}
      <img
        src={`/images/remedies/state-${art}.webp`}
        alt=""
        width={203}
        height={186}
        className={clsx(
          'h-[186px] w-[203px]',
          art === 'loading' && 'motion-safe:animate-[spin_24s_linear_infinite]',
        )}
      />
      <div className="flex flex-col gap-3">
        <p className="text-[24px] font-semibold leading-[33px] text-app-primary-800">{title}</p>
        <p className="whitespace-pre-line font-raleway text-[16px] leading-[19px] text-app-primary-800">
          {text}
        </p>
      </div>
      {children}
    </div>
  );
}

export function DesignLoading({
  text = 'Please wait while we retrieve your data.',
  className,
}: {
  text?: string;
  className?: string;
}) {
  return (
    // Shows after a short wait, so a fast load doesn't flash the big drawing (design-state-in, globals.css).
    <div role="status" aria-label="Loading" className="motion-safe:animate-[design-state-in_0.2s_ease-out_0.3s_both]">
      <Frame art="loading" title="Fetching your data" text={text} className={className}>
        <div className="flex items-center gap-2" aria-hidden>
          {[0, 1, 2].map(i => (
            <span
              key={i}
              style={{ animationDelay: `${i * 0.25}s` }}
              className="h-3 w-3 rounded-full bg-[#BE7B71] motion-safe:animate-[pulse_1s_ease-in-out_infinite] first:bg-app-primary-800"
            />
          ))}
        </div>
      </Frame>
    </div>
  );
}

export function DesignError({
  onRetry,
  text = 'We couldn’t load your data.\nPlease check your internet connection and try again.',
  className,
}: {
  onRetry: () => void;
  text?: string;
  className?: string;
}) {
  return (
    <Frame art="error" title="Something went wrong" text={text} className={className}>
      <button
        type="button"
        onClick={onRetry}
        className="flex h-[49px] items-center gap-2 rounded-[12px] border border-app-primary-800 px-5 text-[24px] font-semibold leading-[33px] text-app-primary-800"
      >
        <RotateCw className="h-6 w-6" strokeWidth={2} aria-hidden />
        Try Again
      </button>
    </Frame>
  );
}
