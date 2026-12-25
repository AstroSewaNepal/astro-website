import clsx from 'clsx';

import { useSecondsLeft } from '@/components/live/use-seconds-left';
import type { HostQueueEntry } from '@/lib/live/host-api';
import { queueStatusLabel } from '@/lib/live/host-ui';

/** A queue row's status. The time to join ticks on this device, from the end time in the list. */
export function QueueStatusBadge({ entry }: { entry: HostQueueEntry }) {
  const endsAt =
    entry.status === 'called' && entry.turnExpiresAt ? Date.parse(entry.turnExpiresAt) : null;
  const secondsLeft = useSecondsLeft(endsAt);
  return (
    <span
      className={clsx(
        'shrink-0 rounded-full px-2.5 py-1 font-app text-[12px] font-semibold tabular-nums',
        entry.status === 'active'
          ? 'bg-app-green text-white'
          : entry.status === 'called'
            ? 'bg-app-accent-400 text-app-dark'
            : 'bg-app-primary-100 text-app-primary-800',
      )}
    >
      {queueStatusLabel(entry, endsAt ? secondsLeft : null)}
    </span>
  );
}
