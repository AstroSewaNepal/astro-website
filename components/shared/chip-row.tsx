'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import clsx from 'clsx';

/**
 * Filter chips (Astro Connect, Remedies) and Home's recommended astrologers: one row that slides sideways at every width, like the app. Desktop adds arrow buttons (a mouse
 * wheel only scrolls up and down) and fades the edge that has more chips behind it.
 */
export function ChipRow({
  children,
  className = 'mt-4',
  rowClassName = 'gap-2 pb-1',
  contained = false,
  small = false,
}: {
  children: React.ReactNode;
  /** The wrapper (spacing above). */
  className?: string;
  /** The sliding row itself: gap and padding (cards need room for their shadow and hover lift). */
  rowClassName?: string;
  /**
   * Inside a card: the row stays within its column (no bleed to the screen edge), the edge with more chips fades at
   * every width, and the desktop arrows sit small inside the edges.
   */
  contained?: boolean;
  /** With `contained`: a single line of text (the profile's detail rows): 20 px arrows, a shorter fade. */
  small?: boolean;
}) {
  const row = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  useEffect(() => {
    const node = row.current;
    if (!node) return;
    const update = () =>
      setEdges({
        start: node.scrollLeft <= 4,
        end: node.scrollLeft + node.clientWidth >= node.scrollWidth - 4,
      });
    update();
    node.addEventListener('scroll', update, { passive: true });
    const resize = new ResizeObserver(update);
    resize.observe(node);
    return () => {
      node.removeEventListener('scroll', update);
      resize.disconnect();
    };
  }, [children]);

  const slide = (direction: 1 | -1) =>
    row.current?.scrollBy({ left: direction * row.current.clientWidth * 0.7, behavior: 'smooth' });
  // A row can sit inside a card that is one big link (the astrologer card): an arrow only slides the row.
  const press = (event: React.MouseEvent, direction: 1 | -1) => {
    event.preventDefault();
    event.stopPropagation();
    slide(direction);
  };
  const arrow = clsx(
    'absolute top-1/2 z-10 hidden -translate-y-1/2 items-center justify-center rounded-full border border-app-primary-100 bg-app-secondary text-primary shadow-[0_6px_14px_-8px_rgba(92,56,23,0.6)] transition-colors hover:bg-white lg:flex',
    small ? 'h-5 w-5' : contained ? 'h-6 w-6' : 'h-9 w-9',
  );
  const arrowIcon = small ? 'h-3.5 w-3.5' : contained ? 'h-4 w-4' : 'h-5 w-5';

  return (
    <div className={clsx('relative', contained && 'min-w-0', className)}>
      <div
        ref={row}
        className={clsx(
          'flex overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          !contained && '-mx-4 px-4 lg:mx-0 lg:px-0',
          rowClassName,
          contained
            ? [
                !edges.start &&
                  !edges.end &&
                  '[mask-image:linear-gradient(to_right,transparent,black_28px,black_calc(100%-28px),transparent)]',
                edges.start &&
                  !edges.end &&
                  '[mask-image:linear-gradient(to_right,black_calc(100%-28px),transparent)]',
                !edges.start &&
                  edges.end &&
                  '[mask-image:linear-gradient(to_right,transparent,black_28px)]',
              ]
            : [
                !edges.start &&
                  !edges.end &&
                  'lg:[mask-image:linear-gradient(to_right,transparent,black_48px,black_calc(100%-48px),transparent)]',
                edges.start &&
                  !edges.end &&
                  'lg:[mask-image:linear-gradient(to_right,black_calc(100%-48px),transparent)]',
                !edges.start &&
                  edges.end &&
                  'lg:[mask-image:linear-gradient(to_right,transparent,black_48px)]',
              ],
        )}
      >
        {children}
      </div>
      {!edges.start ? (
        <button
          type="button"
          aria-label="Scroll left"
          onClick={event => press(event, -1)}
          className={clsx(arrow, contained ? 'left-0' : '-left-4')}
        >
          <ChevronLeft className={arrowIcon} />
        </button>
      ) : null}
      {!edges.end ? (
        <button
          type="button"
          aria-label="Scroll right"
          onClick={event => press(event, 1)}
          className={clsx(arrow, contained ? 'right-0' : '-right-4')}
        >
          <ChevronRight className={arrowIcon} />
        </button>
      ) : null}
    </div>
  );
}
