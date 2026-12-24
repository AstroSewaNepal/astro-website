'use client';

import { useMemo, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import clsx from 'clsx';
import { Info, Loader2, Search, X } from 'lucide-react';

import type { HostSession, HostState, HostViewer } from '@/lib/live/host-session';
import { callTypeLabel, type EndStreamBlock, QUEUE_END_NOTE, queueStatusLabel } from '@/lib/live/host-ui';

// The host's panels (doc 18 step 4): the call queue, the viewer list with Remove, and the End stream question.
// Bottom sheets on phones (like the app's), centred cards on desktop.

const SHEET =
  'fixed inset-x-0 bottom-0 z-[81] flex max-h-[80vh] flex-col rounded-t-[24px] bg-app-secondary px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-4 outline-none lg:inset-x-auto lg:bottom-auto lg:left-1/2 lg:top-1/2 lg:w-[440px] lg:max-h-[min(640px,84vh)] lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-[20px]';
const CARD =
  'fixed left-1/2 top-1/2 z-[86] flex w-[calc(100%-48px)] max-w-[360px] -translate-x-1/2 -translate-y-1/2 flex-col gap-2.5 rounded-2xl bg-app-secondary p-5 text-center outline-none';
const PRIMARY_BUTTON =
  'flex h-[50px] w-full items-center justify-center gap-2 rounded-full bg-primary font-app text-[17px] font-semibold text-white disabled:opacity-60';

function SheetHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="shrink-0">
      <div className="flex items-center justify-between">
        <span className="w-8" aria-hidden />
        <DialogPrimitive.Title className="font-app text-[20px] font-semibold text-primary">{title}</DialogPrimitive.Title>
        <DialogPrimitive.Close className="flex h-8 w-8 items-center justify-center rounded-full text-primary" aria-label="Close">
          <X className="h-5 w-5" aria-hidden />
        </DialogPrimitive.Close>
      </div>
      <DialogPrimitive.Description className="mt-1 text-center font-app text-[14px] text-app-neutral-600">
        {subtitle}
      </DialogPrimitive.Description>
    </div>
  );
}

function Initial({ name }: { name: string }) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-app-primary-100 font-app text-[16px] font-semibold text-primary">
      {name.charAt(0).toUpperCase() || '?'}
    </span>
  );
}

function InfoNote({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p
      className={clsx(
        'flex shrink-0 items-start gap-2 rounded-xl bg-app-primary-100 px-3 py-2.5 text-left font-app text-[14px] leading-5 text-primary',
        className,
      )}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

function EmptyNote({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="flex flex-col items-center gap-1 py-8 text-center">
      <p className="font-app text-[16px] font-medium text-app-neutral-600">{title}</p>
      <p className="font-app text-[14px] text-app-neutral-500">{hint}</p>
    </div>
  );
}

/** The app's HostQueueSheet: who paid for a call and where they stand, plus the "accept new callers" switch. */
export function HostQueueDialog({
  open,
  onOpenChange,
  session,
  state,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  session: HostSession;
  state: HostState;
}) {
  const queue = state.queue;
  const entries = queue?.entries ?? [];
  const isOpen = queue?.isQueueOpen ?? true;
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[80] bg-black/45" />
        <DialogPrimitive.Content className={SHEET}>
          <SheetHeader title="Call Queue" subtitle={`${queue?.waitingCount ?? 0} waiting · ${queue?.maxWaiting ?? 5} max`} />

          <div className="mt-3 flex shrink-0 items-center gap-3 rounded-xl border border-app-primary-100 bg-app-neutral-100/70 px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="font-app text-[15px] font-medium text-primary">Accept new callers</p>
              <p className="font-app text-[13px] text-app-neutral-600">
                {isOpen ? 'Viewers can pay to join the call queue' : 'Queue is closed — no new callers can join'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isOpen}
              aria-label="Accept new callers"
              disabled={state.togglingQueue || !queue}
              onClick={() => void session.toggleQueue()}
              className={clsx(
                'relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60',
                isOpen ? 'bg-primary' : 'bg-app-neutral-400',
              )}
            >
              <span
                className={clsx(
                  'absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-[left]',
                  isOpen ? 'left-[22px]' : 'left-0.5',
                )}
              />
            </button>
          </div>

          <InfoNote className="mt-3">{QUEUE_END_NOTE}</InfoNote>

          <div className="mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {!queue ? (
              <Loader2 className="mx-auto my-8 h-7 w-7 animate-spin text-primary" aria-label="Loading" />
            ) : entries.length === 0 ? (
              <EmptyNote title="No one in the queue yet" hint="Viewers who pay for a call slot will appear here." />
            ) : (
              <ul className="flex flex-col gap-2">
                {entries.map(entry => (
                  <li key={entry.queueId} className="flex items-center gap-3 rounded-xl border border-app-primary-100 bg-app-neutral-100/70 px-3 py-2">
                    <Initial name={entry.userName} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-app text-[15px] font-medium text-primary">{entry.userName}</p>
                      <p className="truncate font-app text-[13px] text-app-neutral-600">{callTypeLabel(entry.callType)}</p>
                    </div>
                    <span
                      className={clsx(
                        'shrink-0 rounded-full px-2.5 py-1 font-app text-[12px] font-semibold',
                        entry.status === 'active'
                          ? 'bg-app-green text-white'
                          : entry.status === 'called'
                            ? 'bg-app-accent-400 text-app-dark'
                            : 'bg-app-primary-100 text-primary',
                      )}
                    >
                      {queueStatusLabel(entry)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** The app's HostViewerSheet: who is watching right now, with search and Remove (they cannot come back). */
export function HostViewersDialog({
  open,
  onOpenChange,
  session,
  state,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  session: HostSession;
  state: HostState;
}) {
  const [query, setQuery] = useState('');
  const [target, setTarget] = useState<HostViewer | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const viewers = state.viewers;
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? viewers.filter(v => v.name.toLowerCase().includes(q)) : viewers;
  }, [query, viewers]);
  const removing = target !== null && state.kicking === target.id;

  const remove = async () => {
    if (!target) return;
    setFailed(null);
    if (await session.kick(target.id)) setTarget(null);
    else setFailed(session.getState().error ?? 'Could not remove this viewer.');
  };
  const closeConfirm = () => {
    if (removing) return;
    setTarget(null);
    setFailed(null);
    session.clearError();
  };

  return (
    <>
      <DialogPrimitive.Root
        open={open}
        onOpenChange={next => {
          if (!next) setQuery('');
          onOpenChange(next);
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-[80] bg-black/45" />
          <DialogPrimitive.Content className={clsx(SHEET, 'h-[75vh] lg:h-auto')}>
            <SheetHeader
              title="Viewers"
              subtitle={query.trim() ? `${shown.length} of ${viewers.length} viewers` : `${viewers.length} watching now`}
            />
            {viewers.length > 0 ? (
              <label className="mt-3 flex h-11 shrink-0 items-center gap-2 rounded-full border border-app-primary-200 bg-app-neutral-100 px-3">
                <Search className="h-4 w-4 shrink-0 text-app-neutral-500" aria-hidden />
                <input
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Search viewers by name..."
                  aria-label="Search viewers by name"
                  className="h-full min-w-0 flex-1 bg-transparent font-app text-[15px] text-app-dark outline-none placeholder:text-app-neutral-500"
                />
              </label>
            ) : null}
            <div className="mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {viewers.length === 0 ? (
                <EmptyNote title="No viewers connected right now" hint="Only viewers currently in the stream appear here." />
              ) : shown.length === 0 ? (
                <EmptyNote title="No viewers match your search" hint="Try a different name." />
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {shown.map(viewer => (
                    <li key={viewer.id} className="flex items-center gap-3 rounded-[8px] border border-[#E5E5E5] bg-white p-3.5">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-app-secondary font-app text-[16px] font-bold text-primary">
                        {viewer.name.charAt(0).toUpperCase() || '?'}
                      </span>
                      <p className="min-w-0 flex-1 truncate font-app text-[14px] font-medium leading-5 text-primary">{viewer.name}</p>
                      <button
                        type="button"
                        onClick={() => {
                          setFailed(null);
                          setTarget(viewer);
                        }}
                        disabled={state.kicking !== null}
                        className="flex h-[34px] min-w-[76px] shrink-0 items-center justify-center rounded-[8px] bg-primary px-3 font-app text-[13px] font-semibold text-white disabled:opacity-70"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      {/* The app's RemoveViewerModal. */}
      <DialogPrimitive.Root open={target !== null} onOpenChange={next => (next ? undefined : closeConfirm())}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-[85] bg-black/50" />
          <DialogPrimitive.Content className={CARD}>
            <DialogPrimitive.Title className="font-app text-[20px] font-semibold text-app-primary-900">
              {failed ? 'Could not remove viewer' : 'Remove viewer?'}
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="font-app text-[15px] leading-[22px] text-app-neutral-600">
              {failed ?? `${target?.name ?? 'This viewer'} will be disconnected and cannot rejoin this stream.`}
            </DialogPrimitive.Description>
            {failed ? (
              <button type="button" className={clsx(PRIMARY_BUTTON, 'mt-2')} onClick={closeConfirm}>
                OK
              </button>
            ) : (
              <>
                <button type="button" className={clsx(PRIMARY_BUTTON, 'mt-2')} disabled={removing} onClick={() => void remove()}>
                  {removing ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
                  Remove
                </button>
                <button type="button" className="self-center py-1.5 font-app text-[15px] text-app-neutral-600" disabled={removing} onClick={closeConfirm}>
                  Cancel
                </button>
              </>
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}

/** A yes/no question over the stream (the app's EndLiveStreamModal and the host's EndCallModal). */
export function HostConfirmDialog({
  open,
  onOpenChange,
  title,
  text,
  confirm,
  busy,
  blocked = null,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  text: string;
  confirm: string;
  busy: boolean;
  /** Not possible right now: the reason replaces the text and the button is off. */
  blocked?: EndStreamBlock | null;
  onConfirm: () => void;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={next => (busy ? undefined : onOpenChange(next))}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[85] bg-black/50" />
        <DialogPrimitive.Content className={CARD}>
          <DialogPrimitive.Title className="font-app text-[20px] font-semibold text-app-primary-900">{title}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="font-app text-[15px] leading-[22px] text-app-neutral-600">
            {blocked?.reason ?? text}
          </DialogPrimitive.Description>
          {blocked ? <InfoNote>{blocked.hint}</InfoNote> : null}
          <button
            type="button"
            className={clsx(PRIMARY_BUTTON, 'mt-2 disabled:cursor-not-allowed')}
            disabled={busy || !!blocked}
            onClick={onConfirm}
          >
            {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
            {confirm}
          </button>
          <DialogPrimitive.Close className="self-center py-1.5 font-app text-[15px] text-app-neutral-600" disabled={busy}>
            {blocked ? 'Close' : 'Cancel'}
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
