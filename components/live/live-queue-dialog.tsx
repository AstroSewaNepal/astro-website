'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { Loader2, X } from 'lucide-react';

import { useBackendClient } from '@/hooks/use-backend-client';
import type { HostQueueList } from '@/lib/live/host-api';
import { callTypeLabel, queueStatusLabel } from '@/lib/live/host-ui';

/**
 * The app's viewer Call Queue sheet (its HostQueueSheet in viewer mode, behind the rail's Queue button): who is
 * waiting for a call and who is on one. Read-only: it only lists GET /live/queue/list, refreshed every 10 seconds
 * while open, like the app. Joining the queue stays with Call Now.
 */
export function LiveQueueDialog({
  open,
  onOpenChange,
  roomId,
  myId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roomId: string | null;
  myId: string | null;
}) {
  const backend = useBackendClient();
  const queue = useQuery({
    queryKey: ['live', 'viewer-queue', roomId],
    queryFn: () =>
      backend.get<HostQueueList>(`/live/queue/list?roomId=${encodeURIComponent(roomId ?? '')}`),
    enabled: open && !!roomId,
    refetchInterval: open ? 10_000 : false,
    staleTime: 5_000,
  });
  const entries = Array.isArray(queue.data?.entries) ? queue.data.entries : [];
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[80] bg-black/45" />
        <DialogPrimitive.Content className="fixed inset-x-0 bottom-0 z-[81] flex max-h-[80vh] flex-col rounded-t-[24px] bg-app-secondary px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-4 outline-none lg:inset-x-auto lg:bottom-auto lg:left-1/2 lg:top-1/2 lg:max-h-[min(640px,84vh)] lg:w-[440px] lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-[20px]">
          <div className="shrink-0">
            <div className="flex items-center justify-between">
              <span className="w-8" aria-hidden />
              <DialogPrimitive.Title className="font-app text-[20px] font-semibold text-app-primary-800">
                Call Queue
              </DialogPrimitive.Title>
              <DialogPrimitive.Close
                className="flex h-8 w-8 items-center justify-center rounded-full text-app-primary-800"
                aria-label="Close"
              >
                <X className="h-5 w-5" aria-hidden />
              </DialogPrimitive.Close>
            </div>
            <DialogPrimitive.Description className="mt-1 text-center font-app text-[14px] text-app-neutral-600">
              {queue.data?.waitingCount ?? 0} waiting · {queue.data?.maxWaiting ?? 5} max
            </DialogPrimitive.Description>
          </div>

          <div className="mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {queue.isPending ? (
              <Loader2
                className="mx-auto my-8 h-7 w-7 animate-spin text-app-primary-800"
                aria-label="Loading"
              />
            ) : queue.isError ? (
              <p className="py-8 text-center font-app text-[14px] text-app-neutral-600">
                We could not load the queue.{' '}
                <button
                  type="button"
                  onClick={() => void queue.refetch()}
                  className="text-app-primary-800 underline"
                >
                  Try again
                </button>
              </p>
            ) : entries.length === 0 ? (
              <p className="px-4 py-8 text-center font-app text-[14px] font-medium text-app-neutral-600">
                No one is in the call queue right now. Tap Call to join when slots are open.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {entries.map(entry => {
                  const mine = !!myId && entry.userId === myId;
                  const name = mine ? 'You' : entry.userName;
                  return (
                    <li
                      key={entry.queueId}
                      className={clsx(
                        'flex items-center gap-3 rounded-xl border bg-app-neutral-100/70 px-3 py-2',
                        mine ? 'border-app-primary-800' : 'border-app-primary-100',
                      )}
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-app-primary-100 font-app text-[16px] font-semibold text-app-primary-800">
                        {name.charAt(0).toUpperCase() || '?'}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-app text-[15px] font-medium text-app-primary-800">
                          {name}
                        </p>
                        <p className="truncate font-app text-[13px] text-app-neutral-600">
                          {callTypeLabel(entry.callType)}
                        </p>
                      </div>
                      <span
                        className={clsx(
                          'shrink-0 rounded-full px-2.5 py-1 font-app text-[12px] font-semibold',
                          entry.status === 'active'
                            ? 'bg-app-green text-white'
                            : entry.status === 'called'
                              ? 'bg-app-accent-400 text-app-dark'
                              : 'bg-app-primary-100 text-app-primary-800',
                        )}
                      >
                        {queueStatusLabel(entry)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
