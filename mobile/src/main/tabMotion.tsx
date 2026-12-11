// The bar's pages slide with its pill (10 Dec 2026, his ask: "when the pill is moving, same speed the screen also
// moving ... very smooth and fast ... without lagging"): the slides of ui/slides.tsx, one page per tab of the bar (in
// TAB_ORDER), the pill the bar's own. Main keeps every page laid out (off the screen and not drawn), so a tap only moves
// what is already there.
//
// Telegram's smoothness (11 Dec 2026, his words: "I can't get smooth transition feeling, but telegram is very smooth";
// its code, DrKLO/Telegram: ViewPagerFixed.scrollToPosition, ViewPagerActivity, AndroidUtilities): the same 320 ms and
// ease-out quint; pages moved by whole pixels; nothing else done while they move (its AnimationNotificationsLocker
// holds every update until the move ends). So here: a page's decorations that loop (the crown, a coin's shine, a dot
// that pulses, START bobbing, the owl) sleep while their page is off the screen or sliding (`awake`; ui/awake.ts), and
// wake when its slide ends; Main draws nothing with React until then (its `onSettled`).

import type { ReactNode } from "react";
import { scheduleOnUI } from "react-native-worklets";
import type { SharedValue } from "react-native-reanimated";
import { SlidePage, slideTo, useSlides, type Slides } from "../ui/slides";
import { TAB_ORDER, tabIndex, type TabId } from "../ui/barLook";
import type { AwakeValue } from "../ui/awake";

export { SLIDE_MS } from "../ui/slides";

/** The bar's slides: one page per tab, in TAB_ORDER. */
export type TabMotion = Slides;

export function useTabMotion(start: TabId, slot: number): TabMotion {
  return useSlides(TAB_ORDER.length, tabIndex(start), slot);
}

/** Moves to a page (and the pill to `slot`); `done` runs on the JS thread once it is there. */
export function moveTo(m: TabMotion, to: TabId, slot: number, animate: boolean, done: (to: number) => void): void {
  slideTo(m, tabIndex(to), slot, animate, done);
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

/** A page of the bar: its own layer (ui/slides.tsx `SlidePage`); `awake` its own when more than its slide rests it. */
export function TabSlot({ m, id, width, active, awake, children }: { m: TabMotion; id: TabId; width: number; active: boolean; awake?: AwakeValue; children: ReactNode }) {
  return (
    <SlidePage m={m} i={tabIndex(id)} width={width} active={active} awake={awake}>
      {children}
    </SlidePage>
  );
}

export { TAB_ORDER };
