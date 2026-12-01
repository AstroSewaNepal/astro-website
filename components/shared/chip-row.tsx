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
}: {
  children: React.ReactNode;
  /** The wrapper (spacing above). */
  className?: string;
  /** The sliding row itself: gap and padding (cards need room for their shadow and hover lift). */
  rowClassName?: string;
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
  const arrow =
    'absolute top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-app-primary-100 bg-app-secondary text-primary shadow-[0_6px_14px_-8px_rgba(92,56,23,0.6)] transition-colors hover:bg-white lg:flex';

  return (
    <div className={clsx('relative', className)}>
      <div
        ref={row}
        className={clsx(
          '-mx-4 flex overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden',
          rowClassName,
          !edges.start &&
            !edges.end &&
            'lg:[mask-image:linear-gradient(to_right,transparent,black_48px,black_calc(100%-48px),transparent)]',
          edges.start &&
            !edges.end &&
            'lg:[mask-image:linear-gradient(to_right,black_calc(100%-48px),transparent)]',
          !edges.start &&
            edges.end &&
            'lg:[mask-image:linear-gradient(to_right,transparent,black_48px)]',
        )}
      >
        {children}
      </div>
      {!edges.start ? (
        <button
          type="button"
          aria-label="Scroll left"
          onClick={() => slide(-1)}
          className={`${arrow} -left-4`}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      ) : null}
      {!edges.end ? (
        <button
          type="button"
          aria-label="Scroll right"
          onClick={() => slide(1)}
          className={`${arrow} -right-4`}
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      ) : null}
    </div>
  );
}
