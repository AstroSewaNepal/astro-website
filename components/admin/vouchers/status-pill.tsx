import clsx from 'clsx';

const TONES = {
  good: { pill: 'bg-app-green/10', dot: 'bg-app-green' },
  waiting: { pill: 'bg-app-accent-100', dot: 'bg-app-accent-500' },
  off: { pill: 'bg-app-neutral-200', dot: 'bg-app-neutral-500' },
};

export function StatusPill({ tone, label }: { tone: keyof typeof TONES; label: string }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 font-mukta text-xs font-medium text-app-neutral-700',
        TONES[tone].pill,
      )}
    >
      <span className={clsx('h-1.5 w-1.5 rounded-full', TONES[tone].dot)} aria-hidden />
      {label}
    </span>
  );
}
