// The bar's pages slide with its pill (10 Dec 2026, his ask: "when the pill is moving, same speed the screen also
// moving ... very smooth and fast ... without lagging"). Each page keeps its place on the UI thread: 0 on the screen,
// -1 off to the left, 1 off to the right. A tap sends the chosen page to 0, every page on the screen off to its side
// (the pages before it to the left, the ones after it to the right) and the pill to its place in the bar, with one
// timing: they start on the same frame and stop together. A tap while they move starts from where each one is, so
// nothing jumps. Nothing here waits for React: Main keeps every page laid out (off the screen and not drawn), so a tap
// only moves what is already there.

import type { ReactNode } from "react";
import { StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";
import { TAB_ORDER, tabIndex, type TabId } from "../ui/barLook";

/** Telegram's own curve for such moves (ease-out quint): quick off the mark, a long soft stop. */
export const SLIDE_MS = 340;
const SLIDE = { duration: SLIDE_MS, easing: Easing.bezier(0.23, 1, 0.32, 1) };

export type TabMotion = {
  /** Each page's place, in TAB_ORDER: 0 on the screen, -1 / 1 off to the left / right. */
  off: SharedValue<number>[];
  /** The pill's place in the bar (a slot; between two while it moves), and where its move began and ends. */
  pill: SharedValue<number>;
  pillFrom: SharedValue<number>;
  pillTo: SharedValue<number>;
};

const place = (i: number, on: number) => (i === on ? 0 : i < on ? -1 : 1);

export function useTabMotion(start: TabId, slot: number): TabMotion {
  const on = tabIndex(start);
  const o0 = useSharedValue(place(0, on));
  const o1 = useSharedValue(place(1, on));
  const o2 = useSharedValue(place(2, on));
  const o3 = useSharedValue(place(3, on));
  const pill = useSharedValue(slot);
  const pillFrom = useSharedValue(slot);
  const pillTo = useSharedValue(slot);
  return { off: [o0, o1, o2, o3], pill, pillFrom, pillTo };
}

function slide(off: SharedValue<number>[], pill: SharedValue<number>, pillFrom: SharedValue<number>, pillTo: SharedValue<number>, to: number, slot: number, animate: boolean, done: (to: number) => void) {
  "worklet";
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
            if (finished) scheduleOnRN(done, to);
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
  // A page that isn't in the bar (the chat page before the owner opened Us) leaves the pill where it is.
  if (slot >= 0) {
    pillFrom.set(pill.get());
    pillTo.set(slot);
    pill.set(animate ? withTiming(slot, SLIDE) : slot);
  }
  if (!animate) scheduleOnRN(done, to);
}

/** Moves to a page (and the pill to `slot`); `done` runs on the JS thread once it is there. */
export function moveTo(m: TabMotion, to: TabId, slot: number, animate: boolean, done: (to: number) => void): void {
  scheduleOnUI(slide, m.off, m.pill, m.pillFrom, m.pillTo, tabIndex(to), slot, animate, done);
}

/** The pill to a slot at once (the bar's pages changed: Chat came or went). */
export function pillAt(m: TabMotion, slot: number): void {
  scheduleOnUI(
    (pill: SharedValue<number>, from: SharedValue<number>, to: SharedValue<number>, k: number) => {
      "worklet";
      pill.set(k);
      from.set(k);
      to.set(k);
    },
    m.pill,
    m.pillFrom,
    m.pillTo,
    slot,
  );
}

/** A page's own layer: where its place puts it, and not drawn at all while it is off the screen. */
export function TabSlot({ m, id, width, active, children }: { m: TabMotion; id: TabId; width: number; active: boolean; children: ReactNode }) {
  const o = m.off[tabIndex(id)];
  const st = useAnimatedStyle(() => {
    const x = o.get();
    return { opacity: Math.abs(x) >= 0.999 ? 0 : 1, transform: [{ translateX: x * width }] };
  });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, st]} pointerEvents={active ? "auto" : "none"} importantForAccessibility={active ? "auto" : "no-hide-descendants"}>
      {children}
    </Animated.View>
  );
}

export { TAB_ORDER };
