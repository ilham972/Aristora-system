// Pages that slide sideways with a pill: the bottom bar's pages (main/tabMotion.tsx, 10 Dec 2026) and the leaderboard's
// three lists (12 Dec 2026, his ask: "same smoothness, same transitions like navigation bar for each tab in the
// leaderboard page"). Each page keeps its place on the UI thread: 0 on the screen, -1 off to the left, 1 off to the
// right. A tap sends the chosen page to 0, every page on the screen off to its side (the pages before it to the left,
// the ones after it to the right) and the pill to its place, with one timing: they start on the same frame and stop
// together. A tap while they move starts from where each one is, so nothing jumps. Nothing here waits for React: every
// page is laid out already (off the screen and not drawn), so a tap only moves what is there.
//
// Telegram's smoothness (11 Dec 2026, its code, DrKLO/Telegram: ViewPagerFixed.scrollToPosition, ViewPagerActivity):
// 320 ms, ease-out quint; whole pixels; nothing else done while the pages move. A page's loops sleep while it is off the
// screen or sliding (`awake`; ui/awake.ts) and wake when its slide ends.

import { useMemo, type ReactNode } from "react";
import { StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";
import { Awake, wholePx, type AwakeValue } from "./awake";

/** Telegram's own move for a tap on its tabs (ViewPagerActivity's 320 ms, ease-out quint): quick off the mark, a long soft stop. */
export const SLIDE_MS = 320;
export const SLIDE = { duration: SLIDE_MS, easing: Easing.bezier(0.23, 1, 0.32, 1) };

export type Slides = {
  /** Each page's place: 0 on the screen, -1 / 1 off to the left / right. */
  off: SharedValue<number>[];
  /** Each page awake (1: on the screen, its slide ended) or asleep (0: off the screen, or sliding): its loops follow. */
  awake: SharedValue<number>[];
  /** The pill's place (a slot; between two while it moves), and where its move began and ends. */
  pill: SharedValue<number>;
  pillFrom: SharedValue<number>;
  pillTo: SharedValue<number>;
};

const place = (i: number, on: number) => (i === on ? 0 : i < on ? -1 : 1);

/** `count` pages (at most 4), page `on` on the screen and the pill at `slot`: one object for the component's life. */
export function useSlides(count: number, on: number, slot: number): Slides {
  const o0 = useSharedValue(place(0, on));
  const o1 = useSharedValue(place(1, on));
  const o2 = useSharedValue(place(2, on));
  const o3 = useSharedValue(place(3, on));
  const a0 = useSharedValue(on === 0 ? 1 : 0);
  const a1 = useSharedValue(on === 1 ? 1 : 0);
  const a2 = useSharedValue(on === 2 ? 1 : 0);
  const a3 = useSharedValue(on === 3 ? 1 : 0);
  const pill = useSharedValue(slot);
  const pillFrom = useSharedValue(slot);
  const pillTo = useSharedValue(slot);
  // One object for the component's life: what reads it never draws again for a new one.
  return useMemo(
    () => ({ off: [o0, o1, o2, o3].slice(0, count), awake: [a0, a1, a2, a3].slice(0, count), pill, pillFrom, pillTo }),
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );
}

/** The move itself, on the UI thread (a worklet: another worklet may call it, after its own step). */
export function slideNow(m: Slides, to: number, slot: number, animate: boolean, done: (to: number) => void) {
  "worklet";
  const { off, awake, pill, pillFrom, pillTo } = m;
  // Every page sleeps while the pages move; the chosen one wakes once it is there.
  for (let i = 0; i < awake.length; i++) awake[i].set(!animate && i === to ? 1 : 0);
  // The page the eye is on now (the most on the screen, other than the chosen one): the chosen page comes in from its
  // side of it when it was off the screen.
  let here = to;
  let least = 2;
  for (let i = 0; i < off.length; i++) {
    const a = Math.abs(off[i].get());
    if (i !== to && a < least) {
      least = a;
      here = i;
    }
  }
  for (let i = 0; i < off.length; i++) {
    const o = off[i];
    const now = o.get();
    if (i === to) {
      if (!animate) {
        o.set(0);
        continue;
      }
      const from = Math.abs(now) >= 0.999 ? (to > here ? 1 : -1) : now;
      o.set(
        withSequence(
          withTiming(from, { duration: 0 }),
          withTiming(0, SLIDE, (finished) => {
            if (!finished) return;
            awake[to].set(1);
            scheduleOnRN(done, to);
          }),
        ),
      );
      continue;
    }
    const side = i < to ? -1 : 1;
    // Off the screen already: it waits on its side, unseen.
    if (!animate || Math.abs(now) >= 0.999) o.set(side);
    else o.set(withTiming(side, SLIDE));
  }
  // A page without a place for the pill (the chat page before the owner opened Us) leaves the pill where it is.
  if (slot >= 0) {
    pillFrom.set(pill.get());
    pillTo.set(slot);
    pill.set(animate ? withTiming(slot, SLIDE) : slot);
  }
  if (!animate) scheduleOnRN(done, to);
}

/** Moves to page `to` (and the pill to `slot`); `done` runs on the JS thread once it is there. */
export function slideTo(m: Slides, to: number, slot: number, animate: boolean, done: (to: number) => void): void {
  scheduleOnUI(slideNow, m, to, slot, animate, done);
}

/**
 * A page's own layer: where its place puts it (at whole pixels), and not drawn at all while it is off the screen. Its
 * loops follow `awake` (its own by default). Touches and TalkBack only while `active` (React's, set when a slide ends).
 */
export function SlidePage({ m, i, width, active, awake, children }: { m: Slides; i: number; width: number; active: boolean; awake?: AwakeValue; children: ReactNode }) {
  const o = m.off[i];
  const st = useAnimatedStyle(() => {
    const x = o.get();
    return { opacity: Math.abs(x) >= 0.999 ? 0 : 1, transform: [{ translateX: wholePx(x * width) }] };
  });
  return (
    <Awake.Provider value={awake ?? m.awake[i]}>
      <Animated.View style={[StyleSheet.absoluteFill, st]} pointerEvents={active ? "auto" : "none"} importantForAccessibility={active ? "auto" : "no-hide-descendants"}>
        {children}
      </Animated.View>
    </Awake.Provider>
  );
}
