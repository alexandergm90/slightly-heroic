import { useEffect, useState } from 'react';
import { serverNow } from '../stores/tavernStore';

/** Server time, ticking every `ms` while `ticking` (the first tick comes at once, not after `ms`). */
export function useServerClock(ticking: boolean, ms = 500): number {
  const [now, setNow] = useState(serverNow);
  // While stopped, the last reading goes stale. Take a fresh one the moment ticking starts, in the
  // same render, so a just-started countdown doesn't show its stale (too long) value for a frame.
  const [wasTicking, setWasTicking] = useState(ticking);
  if (ticking !== wasTicking) {
    setWasTicking(ticking);
    if (ticking) setNow(serverNow());
  }
  useEffect(() => {
    if (!ticking) return;
    const tick = () => setNow(serverNow());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, ms);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [ticking, ms]);
  return now;
}
