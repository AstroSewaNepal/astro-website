import Image from 'next/image';
import clsx from 'clsx';

/**
 * The app's EmptyComponentWithImage: title, the torn kundali page (ap assets/images/appImages/no-data-paper.png),
 * description. `children` goes underneath (an action such as "Find astrologers").
 */
export function EmptyState({
  title,
  description,
  children,
  className,
}: {
  title: React.ReactNode;
  /** Always given: every empty page has a line under the picture (boss, 2026-12-21). */
  description: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={clsx(
        'flex flex-col items-center gap-5 px-4 py-12 text-center font-app',
        className,
      )}
    >
      <p className="text-[20px] font-medium text-primary">{title}</p>
      <Image
        src="/images/empty/no-data-paper.png"
        alt=""
        width={140}
        height={155}
        className="h-[150px] w-auto object-contain"
      />
      <p className="max-w-[380px] text-[17px] font-semibold text-primary">{description}</p>
      {children}
    </div>
  );
}
