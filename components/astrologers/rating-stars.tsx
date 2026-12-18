import clsx from 'clsx';

import { OutlineStarIcon, SolidStarIcon } from '@/components/astrologers/app-card-icons';

/**
 * The app's rating row (StarRatingDisplay with FontAwesome stars side by side): full stars on outlined empty ones, a
 * part star filled from the left in quarter steps. `size` is the app's starSize (the star is a little wider than
 * tall); the colours default to the astrologer card's maroon on primary200.
 */
export function RatingStars({
  rating,
  size = 12,
  className,
  fullClassName = 'text-app-primary-800',
  emptyClassName = 'text-app-primary-200',
  gap = 0,
}: {
  rating: number;
  size?: number;
  className?: string;
  fullClassName?: string;
  emptyClassName?: string;
  /** Space between stars, in px (the app's starStyle marginHorizontal, doubled). */
  gap?: number;
}) {
  const value = Math.max(0, Math.min(5, rating || 0));
  const box = { width: size * 1.125, height: (size * 12.5) / 12 };
  return (
    <span
      className={clsx('flex', className)}
      style={gap ? { gap } : undefined}
      role="img"
      aria-label={`${value.toFixed(1)} out of 5 stars`}
    >
      {Array.from({ length: 5 }, (_, i) => {
        // The app rounds to quarter stars.
        const fill = Math.round(Math.max(0, Math.min(1, value - i)) * 4) / 4;
        if (fill === 1)
          return <SolidStarIcon key={i} className={clsx('shrink-0', fullClassName)} style={box} />;
        return (
          <span key={i} className="relative shrink-0" style={box}>
            <OutlineStarIcon className={clsx('absolute inset-0', emptyClassName)} style={box} />
            {fill > 0 ? (
              <span
                className="absolute inset-y-0 left-0 overflow-hidden"
                style={{ width: `${fill * 100}%` }}
              >
                <SolidStarIcon className={clsx('max-w-none', fullClassName)} style={box} />
              </span>
            ) : null}
          </span>
        );
      })}
    </span>
  );
}
