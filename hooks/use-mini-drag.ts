'use client';

import { useRef, useState } from 'react';

/** Room kept free around a small floating window. */
export const MINI_MARGIN = 8;

type Offset = { right: number; bottom: number };

/** What fixed right/bottom measure from: the window without its scrollbar. */
const viewport = () => ({
  width: document.documentElement.clientWidth,
  height: document.documentElement.clientHeight,
});

/**
 * Dragging a small floating window (the consultation call's, the live stream's). It keeps its distance from the
 * bottom-right corner (null until first dragged: the default corner). A press that doesn't move is a tap. Buttons
 * inside keep their own clicks.
 */
export function useMiniDrag(active: boolean, onTap: () => void) {
  const [offset, setOffset] = useState<Offset | null>(null);
  const start = useRef<{
    x: number;
    y: number;
    from: Offset;
    width: number;
    height: number;
    moved: boolean;
  } | null>(null);

  const handlers = {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if (!active || e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
      const box = e.currentTarget.getBoundingClientRect();
      const view = viewport();
      start.current = {
        x: e.clientX,
        y: e.clientY,
        from: { right: view.width - box.right, bottom: view.height - box.bottom },
        width: box.width,
        height: box.height,
        moved: false,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      const s = start.current;
      if (!s) return;
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;
      if (!s.moved && Math.hypot(dx, dy) < 6) return;
      s.moved = true;
      const view = viewport();
      const clamp = (v: number, max: number) =>
        Math.min(Math.max(v, MINI_MARGIN), max - MINI_MARGIN);
      setOffset({
        right: clamp(s.from.right - dx, view.width - s.width),
        bottom: clamp(s.from.bottom - dy, view.height - s.height),
      });
    },
    onPointerUp: () => {
      const s = start.current;
      start.current = null;
      if (s && !s.moved) onTap();
    },
    onPointerCancel: () => {
      start.current = null;
    },
  };
  return { offset, handlers };
}
