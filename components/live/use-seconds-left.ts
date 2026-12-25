import { useEffect, useState } from 'react';

/** Seconds until `endsAt`, ticking. */
export function useSecondsLeft(endsAt: number | null): number {
  const [left, setLeft] = useState(() => (endsAt ? Math.ceil((endsAt - Date.now()) / 1000) : 0));
  useEffect(() => {
    if (!endsAt) return;
    const tick = () => setLeft(Math.ceil((endsAt - Date.now()) / 1000));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [endsAt]);
  return endsAt ? Math.max(0, left) : 0;
}
