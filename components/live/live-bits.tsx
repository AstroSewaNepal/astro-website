'use client';

// Small pieces shared by the live viewer and the live host screens.

import { useEffect, useState } from 'react';
import clsx from 'clsx';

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
      <button
        type="button"
        role="status"
        aria-live="polite"
        onClick={onDismiss}
        className={clsx(
          'pointer-events-auto flex w-full max-w-[420px] flex-col gap-0.5 rounded-2xl px-4 py-3 text-left font-app shadow-lg',
          toast.tone === 'good' ? 'bg-[#1f5130] text-white' : toast.tone === 'bad' ? 'bg-primary text-white' : 'bg-[#2b1b14]/95 text-white',
        )}
      >
        <span className="text-[15px] font-semibold">{toast.title}</span>
        {toast.text ? <span className="text-[13px] text-white/85">{toast.text}</span> : null}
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
