'use client';

// Small pieces shared by the live viewer and the live host screens.

import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Check, CheckCheck, Heart, X } from 'lucide-react';

import { countdownTone, formatCountdown } from '@/lib/live/ui';

export type LiveToastMessage = { id: number; tone: 'good' | 'info' | 'bad'; title: string; text: string };

/** The app's live toast: one line or two over the stream, gone after a few seconds or a tap. */
export function LiveToast({ toast, onDismiss }: { toast: LiveToastMessage; onDismiss: () => void }) {
  const { id, tone } = toast;
  useEffect(() => {
    const timer = setTimeout(onDismiss, tone === 'bad' ? 8000 : 5000);
    return () => clearTimeout(timer);
  }, [id, tone, onDismiss]);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[max(72px,calc(env(safe-area-inset-top)+64px))] z-[95] flex justify-center px-4">
      {/* The app's AlertToast: its "live" look (milky, rose outline) for notices, and its error look for problems. */}
      <button
        type="button"
        role="status"
        aria-live="polite"
        onClick={onDismiss}
        className={clsx(
          'pointer-events-auto flex w-full max-w-[420px] items-center gap-3 rounded-[38px] border p-3 text-left font-app shadow-lg',
          tone === 'bad' ? 'border-[#FF3B3B] bg-[#FEECEF] text-[#4D4D4D]' : 'border-[#BE7B71] bg-[#F8F3DF] text-black',
        )}
      >
        <span
          aria-hidden
          className={clsx(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white',
            tone === 'bad' ? 'bg-[#FF3B3B]' : 'bg-[#BE7B71]',
          )}
        >
          {tone === 'bad' ? (
            <X className="h-[18px] w-[18px]" strokeWidth={2.5} />
          ) : tone === 'good' ? (
            <CheckCheck className="h-[18px] w-[18px]" strokeWidth={2.5} />
          ) : (
            <span className="text-[18px] font-bold leading-none">!</span>
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[15px] font-medium leading-5">{toast.title}</span>
          {toast.text ? <span className="text-[12px] leading-4 opacity-70">{toast.text}</span> : null}
        </span>
        <X className="h-[18px] w-[18px] shrink-0" aria-hidden />
      </button>
    </div>
  );
}

/** The app's LiveSlotCountdownPill: time left in the call slot, amber under five minutes, red under one. */
export function CountdownPill({ endsAt }: { endsAt: number }) {
  const [left, setLeft] = useState(() => Math.ceil((endsAt - Date.now()) / 1000));
  useEffect(() => {
    const tick = () => setLeft(Math.ceil((endsAt - Date.now()) / 1000));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [endsAt]);
  const tone = countdownTone(left);
  return (
    <div
      className={clsx(
        'w-fit rounded-full px-3 py-1 font-app text-[12px] font-bold',
        tone === 'urgent' ? 'bg-primary text-white ring-1 ring-white/80' : tone === 'warning' ? 'bg-[#F5C542] text-black' : 'bg-black/55 text-white',
      )}
      aria-label="Time left in the call"
    >
      {formatCountdown(left)}
    </div>
  );
}

export function Avatar({ url, name, size }: { url?: string | null; name: string; size: number }) {
  const style = { width: size, height: size };
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" style={style} className="shrink-0 rounded-full object-cover" />
  ) : (
    <span style={{ ...style, fontSize: Math.round(size * 0.42) }} className="flex shrink-0 items-center justify-center rounded-full bg-[#F1DBD7] font-app font-semibold text-primary">
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

export function Centered({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={clsx('absolute inset-0 flex flex-col items-center justify-center p-6 text-center', className)}>{children}</div>;
}

/**
 * One of the app's own icon files (public/images/live/host) painted in the current text colour, so the web draws
 * exactly the app's glyphs without a copy of every path.
 */
export function MaskIcon({ name, size = 24, className }: { name: string; size?: number; className?: string }) {
  const url = `url(/images/live/host/${name}.svg)`;
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, WebkitMaskImage: url, maskImage: url }}
      className={clsx('block shrink-0 bg-current [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain]', className)}
    />
  );
}

/**
 * Phones: the app's quick actions beside the message bar (LiveChatOverlay), the same for the viewer and the host: a
 * 44px dark pill with the heart and its count, and a 44px dark circle with the share arrow.
 */
export function LiveQuickActions({
  liked,
  count,
  onLike,
  shared,
  onShare,
}: {
  liked: boolean;
  count: string;
  onLike: () => void;
  shared: boolean;
  onShare: () => void;
}) {
  return (
    <>
      <button
        type="button"
        onClick={onLike}
        disabled={liked}
        aria-pressed={liked}
        aria-label="Like"
        className="flex h-11 min-w-11 shrink-0 items-center justify-center gap-[5px] rounded-full bg-black/[0.78] px-3 font-app text-[13px] font-bold text-white"
      >
        <Heart className={clsx('h-[18px] w-[18px]', liked && 'fill-[#FF3B30] text-[#FF3B30]')} aria-hidden />
        {count}
      </button>
      <button
        type="button"
        onClick={onShare}
        aria-label={shared ? 'Link copied' : 'Share'}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-black/[0.78] text-white"
      >
        {shared ? (
          <Check className="h-[18px] w-[18px]" aria-hidden />
        ) : (
          // The app's share-arrow.svg at 16px.
          <svg viewBox="0 0 12 10" className="h-4 w-4" fill="currentColor" aria-hidden>
            <path d="M12 4.66667L7.33333 0V2.66667C2.66667 3.33333 0.666667 6.66667 0 10C1.66667 7.66667 4 6.6 7.33333 6.6V9.33333L12 4.66667Z" />
          </svg>
        )}
      </button>
    </>
  );
}
