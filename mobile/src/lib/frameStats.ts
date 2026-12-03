// The frame counting itself, pure (tests/frames.test.ts): how many frames, how many dropped, at which screen rate.
// 0 dropped = smooth. The collecting (on the phone's two threads) is in frames.ts.

export type FrameStats = {
  frames: number;
  /** How long the moment lasted. */
  ms: number;
  fps: number;
  /** The screen's refresh rate the frames show (60, 90, 120...). */
  hz: number;
  /** Frames the phone should have drawn and didn't. */
  dropped: number;
  /** The longest gap between two frames. */
  worst: number;
};

const RATES = [60, 90, 120, 144];

/** The refresh interval the frame times show: their 10th percentile, snapped to a usual screen rate when close. */
export function intervalOf(deltas: number[]): number {
  const sorted = deltas.filter((d) => d > 0).sort((a, b) => a - b);
  if (!sorted.length) return 1000 / 60;
  const p10 = sorted[Math.floor(sorted.length * 0.1)];
  for (const hz of RATES) {
    const iv = 1000 / hz;
    if (Math.abs(p10 - iv) / iv < 0.12) return iv;
  }
  return p10;
}

export function statsOf(deltas: number[], hzKnown?: number | null): FrameStats {
  const ds = deltas.filter((d) => Number.isFinite(d) && d > 0);
  const ms = ds.reduce((a, b) => a + b, 0);
  if (!ds.length || ms <= 0) return { frames: 0, ms: 0, fps: 0, hz: hzKnown ?? 0, dropped: 0, worst: 0 };
  const iv = hzKnown ? 1000 / hzKnown : intervalOf(ds);
  let dropped = 0;
  for (const d of ds) dropped += Math.max(0, Math.round(d / iv) - 1);
  return {
    frames: ds.length,
    ms: Math.round(ms),
    fps: Math.round((ds.length * 1000) / ms),
    hz: Math.round(1000 / iv),
    dropped,
    worst: Math.round(Math.max(...ds)),
  };
}
