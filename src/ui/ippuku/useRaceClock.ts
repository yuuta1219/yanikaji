import { useEffect, useState } from 'react';

/** startAt（ミリ秒の時刻）からの経過秒を、毎フレーム返す。null のあいだは 0 */
export function useRaceClock(startAt: number | null, now: () => number = Date.now): number {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (startAt === null) {
      setT(0);
      return;
    }
    let id = 0;
    const tick = () => {
      setT(Math.max(0, (now() - startAt) / 1000));
      id = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(id);
  }, [startAt, now]);
  return t;
}
