import clsx from 'clsx';

/** All / Unread switch of the bell's pop-up and the notifications page. */
export function NotificationTabs({
  onlyUnread,
  onChange,
}: {
  onlyUnread: boolean;
  onChange: (onlyUnread: boolean) => void;
}) {
  return (
    <div className="flex shrink-0 gap-1.5">
      <Tab on={!onlyUnread} onClick={() => onChange(false)}>
        All
      </Tab>
      <Tab on={onlyUnread} onClick={() => onChange(true)}>
        Unread
      </Tab>
    </div>
  );
}

function Tab({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={clsx(
        'rounded-full px-3 py-1 font-app text-[14px] font-semibold',
        on
          ? 'bg-app-primary-800 text-app-secondary'
          : 'text-app-primary-800 hover:bg-app-primary-800/[0.07]',
      )}
    >
      {children}
    </button>
  );
}
