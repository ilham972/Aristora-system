// Frames during a moment (the reveal): how many the phone drew on each thread, how many it dropped. 0 dropped = smooth.
// - UI thread: where every animation runs (Reanimated, Skia). A dropped frame here is a stutter he sees.
// - JS thread: the app's own code (sounds, timers, React). A dropped frame here delays taps, not animations.
// The counting is pure (frameStats.ts); useFrameMeter collects the frame times while a moment plays.

import { useCallback, useRef } from "react";
import { useFrameCallback, useSharedValue } from "react-native-reanimated";
import { statsOf } from "./frameStats";

export type { FrameStats } from "./frameStats";

/** The first frames after starting can carry the pause before it: they are left out (`skip`, 2 by default). */
const SKIP = 2;

export function useFrameMeter(skip = SKIP) {
  const ui = useSharedValue<number[]>([]);
  const seen = useSharedValue(0);
  const cb = useFrameCallback((f) => {
    "worklet";
    const d = f.timeSincePreviousFrame;
    seen.set(seen.get() + 1);
    if (d === null || seen.get() <= skip) return;
    ui.modify((a) => {
      "worklet";
      a.push(d);
      return a;
    });
  }, false);
  const js = useRef<{ raf: number; last: number; n: number; d: number[] } | null>(null);

  const start = useCallback(() => {
    ui.set([]);
    seen.set(0);
    cb.setActive(true);
    if (js.current) cancelAnimationFrame(js.current.raf);
    const st = { raf: 0, last: 0, n: 0, d: [] as number[] };
    const tick = (t: number) => {
      st.n++;
      if (st.last && st.n > skip) st.d.push(t - st.last);
      st.last = t;
      st.raf = requestAnimationFrame(tick);
    };
    st.raf = requestAnimationFrame(tick);
    js.current = st;
  }, [cb, seen, ui, skip]);

  const stop = useCallback(
    (hz?: number | null) => {
      cb.setActive(false);
      const st = js.current;
      js.current = null;
      if (st) cancelAnimationFrame(st.raf);
      return { ui: statsOf(ui.get(), hz), js: statsOf(st?.d ?? [], hz) };
    },
    [cb, ui],
  );

  return { start, stop };
}
