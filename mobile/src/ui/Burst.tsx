// The celebration layer: one full-screen Skia canvas over a screen (it never takes a tap) that throws confetti and
// flies the XP gems to the top row. Everything is worked out from time on the UI thread: each piece of confetti flies
// with air drag and gravity, spins and flips like paper; each gem curves to its target and lands on time, so the
// JavaScript can ring the coin sound and bump the counter at the very moment it lands.
// Colours: ARISTORA's palette only (no green).

import { Canvas, Picture, Skia, type SkPath } from "@shopify/react-native-skia";
import { forwardRef, useImperativeHandle, useRef } from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import { useDerivedValue, useFrameCallback, useSharedValue } from "react-native-reanimated";
import { GEM_PATHS } from "./kit";
import { C } from "./theme";

export type BurstHandle = {
  /** Confetti from (x, y): `n` pieces, `power` 1 = a Level, 1.4 = a perfect one. */
  burst(x: number, y: number, n: number, power?: number): void;
  /** `n` gems from one point to another, one after another; `onLand(i)` as each one lands. Returns when the last lands (ms). */
  fly(from: { x: number; y: number }, to: { x: number; y: number }, n: number, onLand: (i: number) => void): number;
};

const COLORS = [C.brand, C.gold, C.gem, C.right, C.flame, C.brandMid, C.goldHi];
// One piece of confetti: x0 y0 vx vy rot0 spin flip phase colour shape w h start
const CF = 13;
// One gem: x0 y0 x1 y1 cx cy start duration
const GF = 8;
const CONFETTI_MS = 2600;
const GEM_MS = 620;
const GEM_GAP = 75;
/** Air drag and gravity (points per second): confetti slows fast and falls slowly, like paper. */
const DRAG = 3.2;
const GRAVITY = 700;

export const Burst = forwardRef<BurstHandle>(function Burst(_props, ref) {
  const { width, height } = useWindowDimensions();
  const clock = useSharedValue(0);
  const confetti = useSharedValue<number[]>([]);
  const gems = useSharedValue<number[]>([]);
  const gemPaths = useRef<{ a: SkPath; b: SkPath; c: SkPath } | null>(null);
  if (!gemPaths.current) {
    const a = Skia.Path.MakeFromSVGString(GEM_PATHS.a);
    const b = Skia.Path.MakeFromSVGString(GEM_PATHS.b);
    const c = Skia.Path.MakeFromSVGString(GEM_PATHS.c);
    if (a && b && c) gemPaths.current = { a, b, c };
  }
  const gp = gemPaths.current;
  const endAt = useRef(0);
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const tick = useFrameCallback((f) => {
    "worklet";
    clock.set(clock.get() + Math.min(f.timeSincePreviousFrame ?? 16, 50));
  }, false);

  /** Keeps the clock running until the last piece is gone, then stops drawing. */
  const runUntil = (until: number) => {
    endAt.current = Math.max(endAt.current, until);
    tick.setActive(true);
    if (stopTimer.current) clearTimeout(stopTimer.current);
    stopTimer.current = setTimeout(
      () => {
        tick.setActive(false);
        confetti.set([]);
        gems.set([]);
      },
      Math.max(0, endAt.current - clock.get()) + 120,
    );
  };

  useImperativeHandle(ref, () => ({
    burst(x, y, n, power = 1) {
      const t0 = clock.get();
      const list: number[] = [];
      for (let i = 0; i < n; i++) {
        // Upwards in a wide fan, some straight up, a few sideways.
        const a = (-90 + (Math.random() - 0.5) * 150) * (Math.PI / 180);
        const v = (520 + Math.random() * 760) * power;
        list.push(
          x,
          y,
          Math.cos(a) * v,
          Math.sin(a) * v,
          Math.random() * 360,
          (Math.random() - 0.5) * 900,
          5 + Math.random() * 9,
          Math.random() * Math.PI * 2,
          Math.floor(Math.random() * COLORS.length),
          Math.random() < 0.28 ? 1 : 0,
          6 + Math.random() * 4,
          10 + Math.random() * 6,
          t0 + Math.random() * 90,
        );
      }
      confetti.set([...confetti.get().filter((_, k, arr) => keepPiece(arr, k, t0)), ...list]);
      runUntil(t0 + CONFETTI_MS + 120);
    },
    fly(from, to, n, onLand) {
      const t0 = clock.get();
      const list: number[] = [];
      for (let i = 0; i < n; i++) {
        const start = t0 + i * GEM_GAP;
        // Each gem curves its own way up and over to the target.
        const cx = (from.x + to.x) / 2 + (Math.random() - 0.5) * 160;
        const cy = Math.min(from.y, to.y) - 60 - Math.random() * 90;
        list.push(from.x + (Math.random() - 0.5) * 30, from.y + (Math.random() - 0.5) * 20, to.x, to.y, cx, cy, start, GEM_MS);
        setTimeout(() => onLand(i), i * GEM_GAP + GEM_MS);
      }
      gems.set([...gems.get(), ...list]);
      const last = (n - 1) * GEM_GAP + GEM_MS;
      runUntil(t0 + last + 60);
      return last;
    },
  }));

  const picture = useDerivedValue(() => {
    const now = clock.get();
    const rec = Skia.PictureRecorder();
    const canvas = rec.beginRecording(Skia.XYWHRect(0, 0, width, height));
    const cs = confetti.get();
    if (cs.length) {
      const paint = Skia.Paint();
      paint.setAntiAlias(true);
      for (let i = 0; i + CF <= cs.length; i += CF) {
        const t = (now - cs[i + 12]) / 1000;
        if (t < 0 || t > CONFETTI_MS / 1000) continue;
        const e = (1 - Math.exp(-DRAG * t)) / DRAG;
        const x = cs[i] + cs[i + 2] * e;
        const y = cs[i + 1] + (GRAVITY / DRAG) * t + (cs[i + 3] - GRAVITY / DRAG) * e;
        if (y > height + 40) continue;
        const fade = t > 1.8 ? Math.max(0, 1 - (t - 1.8) / 0.8) : 1;
        paint.setColor(Skia.Color(COLORS[cs[i + 8]]));
        paint.setAlphaf(fade);
        canvas.save();
        canvas.translate(x, y);
        canvas.rotate(cs[i + 4] + cs[i + 5] * t, 0, 0);
        // Paper flips: its width turns with it.
        const flip = Math.cos(cs[i + 6] * t + cs[i + 7]);
        canvas.scale(Math.max(0.12, Math.abs(flip)), 1);
        const w = cs[i + 10];
        const h = cs[i + 11];
        if (cs[i + 9] === 1) canvas.drawCircle(0, 0, w * 0.55, paint);
        else canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(-w / 2, -h / 2, w, h), 2, 2), paint);
        canvas.restore();
      }
    }
    const gs = gems.get();
    if (gs.length && gp) {
      const pa = Skia.Paint();
      pa.setAntiAlias(true);
      pa.setColor(Skia.Color(C.gem));
      const pb = Skia.Paint();
      pb.setAntiAlias(true);
      pb.setColor(Skia.Color(C.gem2));
      const pc = Skia.Paint();
      pc.setAntiAlias(true);
      pc.setColor(Skia.Color(C.gemHi));
      pc.setAlphaf(0.6);
      for (let i = 0; i + GF <= gs.length; i += GF) {
        const p = (now - gs[i + 6]) / gs[i + 7];
        if (p < 0 || p > 1) continue;
        // Ease in and out along a curve: a quick lift, a swoop into the counter.
        const q = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        const u = 1 - q;
        const x = u * u * gs[i] + 2 * u * q * gs[i + 4] + q * q * gs[i + 2];
        const y = u * u * gs[i + 1] + 2 * u * q * gs[i + 5] + q * q * gs[i + 3];
        const s = (1.35 - 0.6 * q) * (22 / 24);
        canvas.save();
        canvas.translate(x - 11, y - 11);
        canvas.rotate(Math.sin(p * Math.PI) * 25, 12 * s, 12 * s);
        canvas.scale(s, s);
        canvas.drawPath(gp.a, pa);
        canvas.drawPath(gp.b, pb);
        canvas.drawPath(gp.c, pc);
        canvas.restore();
      }
    }
    return rec.finishRecordingAsPicture();
  });

  return (
    <Canvas style={[StyleSheet.absoluteFill, { width, height }]} pointerEvents="none">
      <Picture picture={picture} />
    </Canvas>
  );
});

/** A piece already on its way keeps flying when new ones are added (only finished ones are dropped). */
function keepPiece(arr: number[], k: number, now: number): boolean {
  const start = Math.floor(k / CF) * CF;
  return now - arr[start + 12] < CONFETTI_MS;
}
